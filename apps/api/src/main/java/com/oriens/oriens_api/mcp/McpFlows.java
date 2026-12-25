package com.oriens.oriens_api.mcp;

import tools.jackson.databind.json.JsonMapper;
import tools.jackson.databind.ObjectMapper;
import com.oriens.oriens_api.security.ApiPrefix;
import jakarta.servlet.http.*;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.oauth2.server.authorization.authentication.*;
import org.springframework.security.oauth2.server.authorization.client.RegisteredClient;
import org.springframework.security.oauth2.server.authorization.client.RegisteredClientRepository;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.util.UriComponentsBuilder;
import java.sql.Timestamp;
import java.time.*;
import java.util.*;

/** Browser proof uses an opaque HttpOnly cookie plus the web session (ADR 018) with its CSRF token.
 * The flow cookie is correlation, never authentication, and cannot approve or retrieve a code by itself. */
public class McpFlows {
    public static final String COOKIE="oriens_mcp_browser";
    private final JdbcTemplate db;private final McpProperties props;private final McpAuthorizations auth;
    private final McpStore grants;private final McpRateLimiter limits;private final Clock clock;
    private final OAuth2AuthorizationCodeRequestAuthenticationProvider provider;
    private final RegisteredClientRepository clients;
    private final ObjectMapper json=JsonMapper.builder().build();
    public McpFlows(JdbcTemplate db,McpProperties props,McpAuthorizations auth,McpStore grants,McpRateLimiter limits,Clock clock,
            OAuth2AuthorizationCodeRequestAuthenticationProvider provider,RegisteredClientRepository clients) {
        this.db=db;this.props=props;this.auth=auth;this.grants=grants;this.limits=limits;this.clock=clock;this.provider=provider;this.clients=clients;
    }
    record Request(String client,String redirect,String state,Set<String> scopes,Map<String,Object> additional) {}
    public record Decision(Long version,Boolean approve,String name,Set<String> scopes,Set<Long> allowedProjectIds,Boolean allowStandaloneTasks) {}
    @io.swagger.v3.oas.annotations.media.Schema(name = "McpAuthorizationRequest")
    public record Summary(UUID id,long version,String clientId,String clientName,Set<String> requestedScopes,Instant expiresAt) {}
    private static String cookie(HttpServletRequest request,UUID id) {
        if(request.getCookies()!=null) for(var c:request.getCookies()) if(c.getName().equals(COOKIE+"_"+id))return c.getValue();
        throw McpStore.denied();
    }
    @Transactional(timeout=10)
    public UUID begin(HttpServletRequest request,HttpServletResponse response) {
        // Security 7 validates client, redirect, scopes, resource and PKCE before its login entry point.
        // Only the authenticated continuation below may ask the provider to issue a code.
        if(!(request.getAttribute(OAuth2AuthorizationCodeRequestAuthenticationToken.class.getName())
                instanceof OAuth2AuthorizationCodeRequestAuthenticationToken input) || !input.isValidated())
            throw McpStore.invalid("Solicitação OAuth inválida.");
        if(!limits.acquire(Map.of("authorize:"+McpAuthorizations.hash(request.getRemoteAddr()+":"+input.getClientId()),10)))
            throw new com.oriens.oriens_api.exception.WorkDomainException("RATE_LIMITED",null,"Aguarde antes de tentar novamente.");
        UUID id=UUID.randomUUID();
        String browser=new org.springframework.security.crypto.keygen.Base64StringKeyGenerator(Base64.getUrlEncoder().withoutPadding(),32).generateKey();
        // One cookie per path the SPA may call: the prefixed one, and the old one, which the proxy moves under /api.
        String path="/integrations/mcp/authorization-requests/"+id;
        for(String scope:List.of(path,ApiPrefix.V1+path))
            response.addHeader("Set-Cookie",org.springframework.http.ResponseCookie.from(COOKIE+"_"+id,browser).httpOnly(true)
                .secure("https".equals(props.issuer().getScheme())).sameSite("Lax").path(scope).maxAge(Duration.ofMinutes(10)).build().toString());
        Request flow=new Request(input.getClientId(),input.getRedirectUri(),input.getState(),input.getScopes(),input.getAdditionalParameters());
        String value;
        try{value=auth.protect(json.writeValueAsString(flow));}catch(Exception e){throw new IllegalStateException("Cannot persist OAuth flow",e);}
        db.update("insert into mcp_authorization_flows(id,browser_hash,encrypted_request,expires_at) values(?,?,?,?)",id,McpAuthorizations.hash(browser),value,Timestamp.from(clock.instant().plusSeconds(600)));
        return id;
    }
    /** The open flow of this browser; the caller's session picks the account. Reading it never writes. */
    private Map<String,Object> open(long owner,UUID id,HttpServletRequest request,boolean lock) {
        var rows=db.queryForList(lock?"select * from mcp_authorization_flows where id=? for update":"select * from mcp_authorization_flows where id=?",id);
        if(rows.isEmpty())throw McpStore.missing();var row=rows.get(0);
        if(!McpAuthorizations.hash(cookie(request,id)).equals(row.get("browser_hash")) || row.get("completed_at")!=null
                || !clock.instant().isBefore(((Timestamp)row.get("expires_at")).toInstant()))throw McpStore.missing();
        if(row.get("user_id")!=null && ((Number)row.get("user_id")).longValue()!=owner)throw McpStore.missing();
        return row;
    }
    private Request data(Map<String,Object> row) {
        try{return json.readValue(auth.reveal((String)row.get("encrypted_request")),Request.class);}
        catch(Exception e){throw new IllegalStateException("Cannot load OAuth flow",e);}
    }
    private RegisteredClient registeredClient(Request request) {
        var client = clients.findByClientId(request.client);
        if (client == null) throw McpStore.missing();
        return client;
    }
    @Transactional(readOnly=true,timeout=10)
    public Summary summary(long owner,UUID id,HttpServletRequest request) {
        var row=open(owner,id,request,false);var r=data(row);
        return new Summary(id,((Number)row.get("version")).longValue(),r.client,registeredClient(r).getClientName(),r.scopes,((Timestamp)row.get("expires_at")).toInstant());
    }
    @Transactional(timeout=10)
    public Map<String,String> decide(long owner,UUID id,Decision decision,HttpServletRequest request) {
        // The session cookie already passed the CSRF token check; the known frontend Origin is a second boundary.
        if(!props.frontend().toString().replaceAll("/$", "").equals(request.getHeader("Origin")))throw McpStore.denied();
        var row=open(owner,id,request,true);var r=data(row);
        db.update("update mcp_authorization_flows set user_id=? where id=?",owner,id);
        registeredClient(r);
        if(decision.version==null)throw new com.oriens.oriens_api.exception.WorkDomainException("PRECONDITION_REQUIRED","version","Informe a versão do fluxo.");
        if(decision.version<0||decision.version!=((Number)row.get("version")).longValue())throw new com.oriens.oriens_api.exception.WorkDomainException("VERSION_CONFLICT","version","A solicitação mudou.");
        if(decision.approve==null)throw McpStore.invalid("Informe sua decisão.");
        var redirect=UriComponentsBuilder.fromUriString(r.redirect);
        if(Boolean.TRUE.equals(decision.approve)) {
            if(decision.scopes==null||decision.allowedProjectIds==null||decision.allowStandaloneTasks==null||!r.scopes.containsAll(decision.scopes))
                throw McpStore.invalid("Selecione somente permissões solicitadas pelo cliente.");
            var c=grants.create(owner,r.client,decision.name,decision.scopes,decision.allowedProjectIds,decision.allowStandaloneTasks);
            var principal=UsernamePasswordAuthenticationToken.authenticated(c.id().toString(),null,List.of());
            var input=new OAuth2AuthorizationCodeRequestAuthenticationToken(props.base()+"/oauth2/authorize",r.client,principal,r.redirect,r.state,decision.scopes,r.additional);
            var previous=org.springframework.security.oauth2.server.authorization.context.AuthorizationServerContextHolder.getContext();
            OAuth2AuthorizationCodeRequestAuthenticationToken output;
            try {
                org.springframework.security.oauth2.server.authorization.context.AuthorizationServerContextHolder.setContext(
                    new org.springframework.security.oauth2.server.authorization.context.AuthorizationServerContext() {
                        public String getIssuer(){return props.base();}
                        public org.springframework.security.oauth2.server.authorization.settings.AuthorizationServerSettings getAuthorizationServerSettings(){
                            return org.springframework.security.oauth2.server.authorization.settings.AuthorizationServerSettings.builder().issuer(props.base()).build();
                        }
                    });
                output=(OAuth2AuthorizationCodeRequestAuthenticationToken)provider.authenticate(input);
            } finally {
                if(previous==null) org.springframework.security.oauth2.server.authorization.context.AuthorizationServerContextHolder.resetContext();
                else org.springframework.security.oauth2.server.authorization.context.AuthorizationServerContextHolder.setContext(previous);
            }
            redirect.queryParam("code",output.getAuthorizationCode().getTokenValue());
        } else {redirect.queryParam("error","access_denied");grants.audit(owner,null,"authorization_declined","DENIED");}
        if(r.state!=null)redirect.queryParam("state",r.state);
        redirect.queryParam("iss",props.base());
        db.update("update mcp_authorization_flows set completed_at=?,version=version+1 where id=?",Timestamp.from(clock.instant()),id);
        return Map.of("redirectUrl",redirect.build().encode().toUriString());
    }
}
