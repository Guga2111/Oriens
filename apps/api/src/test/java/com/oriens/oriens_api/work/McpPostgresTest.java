package com.oriens.oriens_api.work;

import com.oriens.oriens_api.support.HttpLogin;
import com.oriens.oriens_api.support.SignedIn;
import org.springframework.test.web.servlet.request.RequestPostProcessor;
import com.oriens.oriens_api.support.PostgresTest;
import tools.jackson.databind.*;
import com.oriens.oriens_api.controller.*;
import com.oriens.oriens_api.entity.*;
import com.oriens.oriens_api.mcp.*;
import com.oriens.oriens_api.repository.*;
import com.oriens.oriens_api.security.*;
import com.oriens.oriens_api.security.manager.CustomAuthManager;
import com.oriens.oriens_api.service.*;
import jakarta.servlet.http.Cookie;
import org.junit.jupiter.api.*;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.autoconfigure.EnableAutoConfiguration;
import org.springframework.boot.persistence.autoconfigure.EntityScan;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.*;
import org.springframework.data.jpa.repository.config.EnableJpaRepositories;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.test.web.servlet.*;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;
import java.net.*;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.time.*;
import java.util.*;
import java.util.concurrent.*;
import static org.assertj.core.api.Assertions.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest(classes=McpPostgresTest.App.class,webEnvironment=SpringBootTest.WebEnvironment.DEFINED_PORT,properties={
 "ORIENS_ATTACHMENT_SIGNING_SECRET=synthetic-attachment-signing-key-0123456789-abcdefghijklmnopqrstuvwxyz",
 "spring.jpa.hibernate.ddl-auto=validate","spring.jpa.open-in-view=false","spring.jpa.show-sql=false",
 "server.port=${MCP_HTTP_PORT:8764}","management.server.port=0","oriens.mcp.enabled=true","oriens.mcp.issuer=http://127.0.0.1:${MCP_HTTP_PORT:8764}","oriens.mcp.frontend=http://127.0.0.1:${MCP_FRONTEND_PORT:5173}",
 "oriens.mcp.encryption-password=synthetic-encryption-password-only-1234567890","oriens.mcp.encryption-salt=0123456789abcdef0123456789abcdef",
 "oriens.mcp.codex-redirects=http://127.0.0.1/callback","oriens.mcp.claude-redirects=http://localhost:8765/callback",
 "oriens.mcp.openbot-enabled=true",
 "spring.task.scheduling.enabled=false"})
@AutoConfigureMockMvc
@PostgresTest
class McpPostgresTest {
 private static final String OPENBOT = "oriens-openbot";
 private static final String OPENBOT_CALLBACK = "http://127.0.0.1:28417/mcp-auth";
 @Configuration(proxyBeanMethods=false) @EnableAutoConfiguration @EntityScan(basePackageClasses=User.class)
 @EnableJpaRepositories(basePackageClasses=UserRepository.class)
 @Import({com.oriens.oriens_api.configuration.RequestIdConfiguration.class,com.oriens.oriens_api.CorsConfig.class,McpConfiguration.class,McpSecurity.class,McpTransport.class,McpController.class,McpMetadataController.class,McpMaintenance.class,
     SecurityConfig.class,com.oriens.oriens_api.auth.SessionConfiguration.class,com.oriens.oriens_api.auth.AuthController.class,WorkOwner.class,UserServiceImpl.class,AccountDeletion.class,PictureDeletions.class,CustomAuthManager.class,
     WorkExceptionHandler.class,WorkRequestBodyAdvice.class,ProjectWorkService.class,ProjectActivityService.class,WorkReadService.class,
     TaskDescriptionCodec.class,TaskAttachmentService.class,TaskAttachmentController.class,
     WorkCreationService.class,TaskLabelService.class,ScopedWorkReadService.class,ProjectController.class,PublicImageUrls.class,TaskController.class,TagController.class,TagServiceImpl.class,FinancialEntryController.class,FinancialEntryServiceImpl.class,FinancialStatisticsService.class,RecurringFinancialService.class,com.oriens.oriens_api.mapper.FinancialMapper.class})
 static class App {
  @Bean BCryptPasswordEncoder passwordEncoder(){return new BCryptPasswordEncoder();}
  @Bean Clock clock(){return Clock.systemUTC();}
  @Bean FileStorageService profileFiles(){return org.mockito.Mockito.mock(FileStorageService.class);}
  @Bean FileStorageProjectService projectFiles(){return org.mockito.Mockito.mock(FileStorageProjectService.class);}
 }
 @Autowired MockMvc mvc;@Autowired ObjectMapper json;@Autowired McpStore store;@Autowired UserRepository users;
 @Autowired JdbcTemplate db;@Autowired PlatformTransactionManager manager;
 @Autowired McpAuthorizations authorizations;@Autowired McpProperties properties;@Autowired McpRateLimiter limits;@Autowired UserServiceImpl accounts;
 long owner,other;RequestPostProcessor session,otherSession;
 @BeforeEach void fixture(){
  User a=user(),b=user();owner=a.getId();other=b.getId();session=session(a);otherSession=session(b);
  db.update("delete from mcp_rate_windows");
 }
 User user(){var u=new User();u.setName("MCP sintético");u.setEmail(UUID.randomUUID()+"@example.invalid");u.setPassword(new BCryptPasswordEncoder().encode("synthetic-password"));return users.save(u);}
 RequestPostProcessor session(User u){return SignedIn.as(u.getEmail(),"USER");}
 /** A real cookie login over HTTP, for proofs that run outside this JVM. */
 HttpLogin httpLogin()throws Exception{return HttpLogin.signIn(java.net.http.HttpClient.newHttpClient(),properties.base(),users.findById(owner).orElseThrow().getEmail(),"synthetic-password");}
 void proofSession(ProcessBuilder command)throws Exception{var login=httpLogin();command.environment().put("MCP_PROOF_COOKIE",login.cookieHeader());command.environment().put("MCP_PROOF_XSRF",login.xsrf());}
 JsonNode body(MvcResult r)throws Exception{return json.readTree(r.getResponse().getContentAsString());}
 String str(Object v)throws Exception{return json.writeValueAsString(v);}
 record Flow(UUID id,Cookie cookie,String verifier,String callback,String client){}
 org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder authorize(
     Set<String> scopes, String client, String callback, String challenge) {
  return get("/oauth2/authorize").queryParam("response_type","code").queryParam("client_id",client).queryParam("redirect_uri",callback)
      .queryParam("scope",String.join(" ",scopes)).queryParam("state","synthetic-state").queryParam("resource",properties.resource())
      .queryParam("code_challenge",challenge).queryParam("code_challenge_method","S256");
 }
 Flow begin(Set<String> scopes,String client)throws Exception{
  String verifier=UUID.randomUUID().toString().replace("-","")+UUID.randomUUID().toString().replace("-","");
  String challenge=Base64.getUrlEncoder().withoutPadding().encodeToString(MessageDigest.getInstance("SHA-256").digest(verifier.getBytes(StandardCharsets.US_ASCII)));
  String callback = switch (client) {
   case "oriens-codex" -> "http://127.0.0.1:54321/callback";
   case "oriens-claude-code" -> "http://localhost:8765/callback";
   case OPENBOT -> OPENBOT_CALLBACK;
   default -> throw new IllegalArgumentException("Unknown test client: " + client);
  };
  var result=mvc.perform(authorize(scopes, client, callback, challenge)).andExpect(status().is3xxRedirection()).andReturn();
  String location=result.getResponse().getRedirectedUrl();assertThat(location).startsWith(properties.frontend()+"/config?mcpFlow=");
  UUID id=UUID.fromString(location.substring(location.indexOf('=')+1));
  assertThat(result.getResponse().getHeaders("Set-Cookie")).extracting(c->c.replaceAll("=[^;]+; Path=","@").replaceAll(";.*",""))
      .containsExactly("oriens_mcp_browser_"+id+"@/api/v1/integrations/mcp/authorization-requests/"+id);
  String cookie=result.getResponse().getHeader("Set-Cookie").split(";",2)[0];
  return new Flow(id,new Cookie(cookie.substring(0,cookie.indexOf('=')),cookie.substring(cookie.indexOf('=')+1)),verifier,callback,client);
 }
 String approve(Flow f,Set<String> scopes,Set<Long> projects)throws Exception{
  mvc.perform(get("/api/v1/integrations/mcp/authorization-requests/"+f.id).with(session).cookie(f.cookie)).andExpect(status().isOk());
  var decision=Map.of("version",0,"approve",true,"name","Teste MCP","scopes",scopes,"allowedProjectIds",projects,"allowStandaloneTasks",false);
  String redirect=body(mvc.perform(post("/api/v1/integrations/mcp/authorization-requests/"+f.id+"/decision").cookie(f.cookie).with(session).header("Origin",properties.frontend().toString())
      .contentType("application/json").content(str(decision))).andExpect(status().isOk()).andReturn()).path("redirectUrl").asText();
  assertThat(redirect).startsWith(f.callback + "?").contains("state=synthetic-state","iss=");
  return org.springframework.web.util.UriComponentsBuilder.fromUriString(redirect).build().getQueryParams().getFirst("code");
 }
 JsonNode exchange(Flow f,String code)throws Exception{
  return body(mvc.perform(post("/oauth2/token").contentType("application/x-www-form-urlencoded").param("client_id",f.client).param("grant_type","authorization_code")
      .param("resource",properties.resource()).param("redirect_uri",f.callback).param("code_verifier",f.verifier).param("code",code)).andExpect(status().isOk()).andReturn());
 }
 JsonNode grant(Set<String> scopes)throws Exception{var f=begin(scopes,"oriens-codex");return exchange(f,approve(f,scopes,Set.of()));}
 MvcResult refresh(String token,int expected,String...scopes)throws Exception{
  var request=post("/oauth2/token").contentType("application/x-www-form-urlencoded").param("client_id","oriens-codex").param("grant_type","refresh_token").param("refresh_token",token).param("resource",properties.resource());
  if(scopes.length>0)request.param("scope",String.join(" ",scopes));return mvc.perform(request).andExpect(status().is(expected)).andReturn();
 }
 MvcResult rpc(String token,String method,String params,int status)throws Exception{
  return mvc.perform(post("/mcp").header("Authorization",token).header("Accept","application/json, text/event-stream").contentType("application/json")
      .content("{\"jsonrpc\":\"2.0\",\"id\":1,\"method\":\""+method+"\",\"params\":"+params+"}")).andExpect(status().is(status)).andReturn();
 }
 @Test void openbotPublicClientReadsOnlyTheConsentedProjectAndCanBeRevoked() throws Exception {
  var scopes = Set.of("mcp:context", "projects:read", "tasks:read");
  Long project = db.queryForObject("insert into project(user_id,title,mode,last_accessed) values(?,'Projeto sintético','SIMPLE',now()) returning id", Long.class, owner);
  db.update("insert into project(user_id,title,mode,last_accessed) values(?,'Fora do recorte OpenBot','SIMPLE',now())", owner);
  var flow = begin(scopes, OPENBOT);
  mvc.perform(get("/api/v1/integrations/mcp/authorization-requests/" + flow.id).with(session).cookie(flow.cookie))
      .andExpect(status().isOk()).andExpect(jsonPath("clientId").value(OPENBOT)).andExpect(jsonPath("clientName").value("OpenBot"))
      .andExpect(jsonPath("requestedScopes").value(org.hamcrest.Matchers.containsInAnyOrder(scopes.toArray(String[]::new))));
  var tokens = exchange(flow, approve(flow, scopes, Set.of(project)));
  assertThat(tokens.has("refresh_token")).isFalse();
  String access = tokens.path("access_token").asText();
  var page = body(rpc("Bearer " + access, "tools/call", "{\"name\":\"oriens_list_projects\",\"arguments\":{}}", 200))
      .at("/result/structuredContent/data");
  assertThat(page.path("totalElements").asLong()).isEqualTo(1);
  assertThat(page.toString()).contains("Projeto sintético").doesNotContain("Fora do recorte OpenBot");
  mvc.perform(post("/oauth2/revoke").contentType("application/x-www-form-urlencoded").param("client_id", OPENBOT).param("token", access))
      .andExpect(status().isOk());
  rpc("Bearer " + access, "tools/list", "{}", 401);
 }

 @Test void openbotRejectsCallbacksOutsideItsRegistration() throws Exception {
  for (String callback : List.of("http://127.0.0.1:28417/callback", "http://127.0.0.1:28418/mcp-auth", "http://localhost:28417/mcp-auth")) {
   mvc.perform(authorize(Set.of("mcp:context"), OPENBOT, callback, "A".repeat(43))).andExpect(status().isBadRequest())
       .andExpect(header().doesNotExist("Location")).andExpect(header().doesNotExist("Set-Cookie"));
  }
 }

 @Test void claudeCodeKeepsItsRegisteredCallbackAndPublicCodeExchange() throws Exception {
  var scopes = Set.of("mcp:context");
  var flow = begin(scopes, "oriens-claude-code");
  mvc.perform(get("/api/v1/integrations/mcp/authorization-requests/" + flow.id).with(session).cookie(flow.cookie))
      .andExpect(status().isOk()).andExpect(jsonPath("clientName").value("Claude Code"));
  assertThat(exchange(flow, approve(flow, scopes, Set.of())).path("access_token").asText()).isNotBlank();
 }

 @Test void publicPkcePersistentRotationAndBoundary()throws Exception{
  var scopes=Set.of("mcp:context","offline_access");var tokens=grant(scopes);
  String access=tokens.path("access_token").asText(),refresh=tokens.path("refresh_token").asText();assertThat(refresh).isNotBlank();
  mvc.perform(get("/api/v1/integrations/mcp/connections").header("Authorization","Bearer "+access)).andExpect(status().isUnauthorized());
  var init=body(rpc("Bearer "+access,"initialize","{\"protocolVersion\":\"2025-06-18\",\"capabilities\":{},\"clientInfo\":{\"name\":\"synthetic\",\"version\":\"1\"}}",200));
  assertThat(init.path("result").path("serverInfo").path("name").asText()).isEqualTo("oriens");
  assertThat(body(rpc("Bearer "+access,"tools/list","{}",200)).path("result").path("tools")).hasSize(1);
  var context=body(rpc("Bearer "+access,"tools/call","{\"name\":\"oriens_get_context\",\"arguments\":{}}",200)).path("result").path("structuredContent");
  assertThat(context.path("data").path("scopes")).hasSize(2);
  assertThat(db.queryForList("select encrypted_value from mcp_oauth_authorizations",String.class)).allSatisfy(v->assertThat(v).doesNotContain(access,refresh));
  var next=body(refresh(refresh,200));assertThat(next.path("refresh_token").asText()).isNotEqualTo(refresh);
  refresh(refresh,400);rpc("Bearer "+next.path("access_token").asText(),"tools/list","{}",401);
 }
 @Test void noOfflineAccessNoRefreshAndNoUnknownTool()throws Exception{
  var token=grant(Set.of("mcp:context"));assertThat(token.has("refresh_token")).isFalse();
  assertThat(body(rpc("Bearer "+token.path("access_token").asText(),"tools/call","{\"name\":\"arbitrary_sql\",\"arguments\":{}}",200)).has("error")).isTrue();
 }
 @Test void consentBindingScopeValidationAndOneUse()throws Exception{
  var scopes=Set.of("mcp:context");var f=begin(scopes,"oriens-codex");
  mvc.perform(get("/api/v1/integrations/mcp/authorization-requests/"+f.id).with(session)).andExpect(status().is4xxClientError());
  mvc.perform(get("/api/v1/integrations/mcp/authorization-requests/"+f.id).cookie(f.cookie).with(session)).andExpect(status().isOk());
  // Reading the consent never writes (CodeQL java/csrf-unprotected-request-type): the decision binds the account.
  mvc.perform(get("/api/v1/integrations/mcp/authorization-requests/"+f.id).cookie(f.cookie).with(otherSession)).andExpect(status().isOk());
  assertThat(db.queryForObject("select user_id from mcp_authorization_flows where id=?",Long.class,f.id)).isNull();
  String code=approve(f,scopes,Set.of());exchange(f,code);
  assertThat(db.queryForObject("select user_id from mcp_authorization_flows where id=?",Long.class,f.id)).isEqualTo(owner);
  mvc.perform(get("/api/v1/integrations/mcp/authorization-requests/"+f.id).cookie(f.cookie).with(session)).andExpect(status().isNotFound());
  mvc.perform(post("/oauth2/token").contentType("application/x-www-form-urlencoded").param("client_id",f.client).param("grant_type","authorization_code")
      .param("resource",properties.resource()).param("redirect_uri",f.callback).param("code_verifier",f.verifier).param("code",code)).andExpect(status().is4xxClientError());
 }
 @Test void reductionRefreshConflictAndRevocationSurviveRepositoryRecreation()throws Exception{
  var token=grant(Set.of("mcp:context","offline_access","finance:read"));
  var persisted=authorizations.findByToken(token.path("access_token").asText(),org.springframework.security.oauth2.server.authorization.OAuth2TokenType.ACCESS_TOKEN);
  assertThat(String.valueOf(persisted.getAccessToken().getClaims().get("iss"))).isEqualTo(properties.base());
  assertThat(persisted.getAccessToken().getClaims().get("aud")).isEqualTo(List.of(properties.resource()));
  var delegated=authorizations.authenticate(token.path("access_token").asText(),properties);var c=store.find(delegated.connectionId(),false);
  mvc.perform(get("/api/v1/integrations/mcp/connections/"+c.id()).with(otherSession)).andExpect(status().isNotFound());
  var reduced=store.patch(owner,c.id(),c.version(),null,Set.of("mcp:context","offline_access"),null,null);
  boolean allowed=store.withPolicy(delegated,p->p.scopes().contains("finance:read"));assertThat(allowed).isFalse();
  refresh(token.path("refresh_token").asText(),400,"mcp:context","offline_access","finance:read");
  var next=body(refresh(token.path("refresh_token").asText(),200));assertThat(next.path("scope").asText()).doesNotContain("finance:read");
  assertThatThrownBy(()->store.patch(owner,c.id(),c.version(),"Lost update",null,null,null)).isInstanceOf(com.oriens.oriens_api.exception.WorkDomainException.class);
  mvc.perform(patch("/api/v1/integrations/mcp/connections/"+c.id()).with(session).contentType("application/json").content("{\"version\":"+reduced.version()+",\"scopes\":[\"mcp:context\",\"offline_access\",\"finance:read\"]}"))
      .andExpect(status().isConflict()).andExpect(jsonPath("code").value("REAUTHORIZATION_REQUIRED"));
  store.revoke(owner,c.id(),reduced.version());store.revoke(owner,c.id(),null);
  var another=new McpStore(db,Clock.systemUTC());assertThat(another.find(c.id(),false).revokedAt()).isNotNull();
  rpc("Bearer "+next.path("access_token").asText(),"tools/list","{}",401);
 }
 @Test void defaultDenyOwnerForeignKeysAndPolicyVersions()throws Exception{
  var c=store.create(owner,"oriens-codex","Restricted",Set.of("mcp:context"),Set.of(),false);
  var delegated=new McpStore.Delegated(c.id(),owner,"oriens-codex",Set.of("mcp:context","finance:read"));
  assertThatThrownBy(()->store.withPolicy(delegated,p->{p.require("finance:read");return true;})).isInstanceOf(com.oriens.oriens_api.exception.WorkDomainException.class);
  Long project=db.queryForObject("insert into project(user_id,title,mode,last_accessed) values(?,'Foreign','SIMPLE',now()) returning id",Long.class,other);
  assertThatThrownBy(()->db.update("insert into mcp_connection_projects values(?,?,?)",c.id(),owner,project)).isInstanceOf(org.springframework.dao.DataIntegrityViolationException.class);
  assertThatThrownBy(()->db.update("insert into mcp_connection_projects values(?,?,?)",c.id(),other,project)).isInstanceOf(org.springframework.dao.DataIntegrityViolationException.class);
  assertThatThrownBy(()->store.create(owner,"oriens-codex","Invalid",Set.of("mcp:context","finance:update"),Set.of(),false)).isInstanceOf(com.oriens.oriens_api.exception.WorkDomainException.class);
  var rename=store.patch(owner,c.id(),c.version(),"Renamed",null,null,null);assertThat(rename.policyRevision()).isEqualTo(c.policyRevision());
 }
 @Test void concurrentManagementAndRefresh()throws Exception{
  var token=grant(Set.of("mcp:context","offline_access"));String refresh=token.path("refresh_token").asText();
  var start=new CountDownLatch(1);var pool=Executors.newFixedThreadPool(2);
  try{
   Callable<Integer> run=()->{start.await();return mvc.perform(post("/oauth2/token").contentType("application/x-www-form-urlencoded").param("client_id","oriens-codex").param("grant_type","refresh_token").param("refresh_token",refresh).param("resource",properties.resource())).andReturn().getResponse().getStatus();};
   var a=pool.submit(run);var b=pool.submit(run);start.countDown();assertThat(List.of(a.get(15,TimeUnit.SECONDS),b.get(15,TimeUnit.SECONDS))).containsExactlyInAnyOrder(200,400);
   rpc("Bearer "+token.path("access_token").asText(),"tools/list","{}",401);
  }finally{pool.shutdownNow();}
 }
 @Test void strictManagementAndSharedLimits()throws Exception{
  var c=store.create(owner,"oriens-codex","Strict",Set.of("mcp:context"),Set.of(),false);
  for(String value:List.of("{\"version\":0,\"name\":null}","{\"version\":0,\"name\":\"A\",\"name\":\"B\"}","{\"version\":0,\"unknown\":true}","{\"version\":\"0\"}"))
   mvc.perform(patch("/api/v1/integrations/mcp/connections/"+c.id()).with(session).contentType("application/json").content(value)).andExpect(status().isBadRequest());
  assertThat(limits.acquire(Map.of("synthetic",1))).isTrue();assertThat(limits.acquire(Map.of("synthetic",1))).isFalse();
  assertThat(db.queryForObject("select count(*) from mcp_rate_windows where bucket='synthetic'",Integer.class)).isEqualTo(1);
 }
 @Test void invalidPkceRedirectResourceAndExpiredGrants()throws Exception{
  for(String callback:List.of("https://attacker.invalid/callback","http://127.0.0.2:54321/callback","http://127.0.0.1:54321/other")){
   mvc.perform(get("/oauth2/authorize").queryParam("response_type","code").queryParam("client_id","oriens-codex").queryParam("redirect_uri",callback)
     .queryParam("scope","mcp:context").queryParam("resource",properties.resource()).queryParam("code_challenge","A".repeat(43)).queryParam("code_challenge_method","S256")).andExpect(status().isBadRequest());
  }
  var scopes=Set.of("mcp:context","offline_access");var f=begin(scopes,"oriens-codex");String code=approve(f,scopes,Set.of());
  mvc.perform(post("/oauth2/token").contentType("application/x-www-form-urlencoded").param("client_id",f.client).param("grant_type","authorization_code").param("code",code)
    .param("code_verifier","X".repeat(64)).param("redirect_uri",f.callback).param("resource",properties.resource())).andExpect(status().is4xxClientError());
  var token=exchange(f,code);String bearer=token.path("access_token").asText();
  var a=authorizations.findByToken(bearer,org.springframework.security.oauth2.server.authorization.OAuth2TokenType.ACCESS_TOKEN);
  var expired=new org.springframework.security.oauth2.core.OAuth2AccessToken(org.springframework.security.oauth2.core.OAuth2AccessToken.TokenType.BEARER,bearer,Instant.now().minusSeconds(901),Instant.now().minusSeconds(1),a.getAccessToken().getToken().getScopes());
  authorizations.save(org.springframework.security.oauth2.server.authorization.OAuth2Authorization.from(a).token(expired,m->m.putAll(a.getAccessToken().getMetadata())).build());
  rpc("Bearer "+bearer,"tools/list","{}",401);
  db.update("update mcp_connections set authorized_at=now()-interval '31 days',expires_at=now()-interval '1 second' where id=?",UUID.fromString(a.getPrincipalName()));
  refresh(token.path("refresh_token").asText(),400);
 }
 @Test void revocationSerializesWithAuthorizedOperation()throws Exception{
  var c=store.create(owner,"oriens-codex","Race",Set.of("mcp:context"),Set.of(),false);
  var d=new McpStore.Delegated(c.id(),owner,c.clientId(),c.scopes());var entered=new CountDownLatch(1);var release=new CountDownLatch(1);var pool=Executors.newFixedThreadPool(2);
  try{
   var operation=pool.submit(()->store.withPolicy(d,p->{entered.countDown();try{if(!release.await(5,TimeUnit.SECONDS))throw new IllegalStateException("timeout");}catch(InterruptedException e){throw new IllegalStateException(e);}store.audit(owner,c.id(),"synthetic_operation","SUCCESS");return true;}));
   assertThat(entered.await(5,TimeUnit.SECONDS)).isTrue();var revocation=pool.submit(()->store.revoke(owner,c.id(),c.version()));
   assertThatThrownBy(()->revocation.get(150,TimeUnit.MILLISECONDS)).isInstanceOf(TimeoutException.class);
   release.countDown();assertThat(operation.get(5,TimeUnit.SECONDS)).isTrue();assertThat(revocation.get(5,TimeUnit.SECONDS).revokedAt()).isNotNull();
   assertThatThrownBy(()->store.withPolicy(d,p->true)).isInstanceOf(com.oriens.oriens_api.exception.WorkDomainException.class);
  }finally{release.countDown();pool.shutdownNow();}
 }
 @Test void auditIsAtomicAndReadFailureReturnsNoData()throws Exception{
  var tokens=grant(Set.of("mcp:context"));String bearer=tokens.path("access_token").asText();var d=authorizations.authenticate(bearer,properties);
  db.execute("create function mcp_test_audit_failure() returns trigger language plpgsql as $$ begin raise exception 'synthetic audit unavailable'; end $$");
  db.execute("create trigger mcp_test_audit_failure before insert on mcp_audit_events for each row execute function mcp_test_audit_failure()");
  try{
   assertThatThrownBy(()->store.withPolicy(d,p->{db.update("update mcp_connections set name='Must rollback' where id=?",d.connectionId());store.audit(owner,d.connectionId(),"synthetic_write","SUCCESS");return true;})).isInstanceOf(org.springframework.dao.DataAccessException.class);
   assertThat(store.find(d.connectionId(),false).name()).isEqualTo("Teste MCP");
   var denied=body(rpc("Bearer "+bearer,"tools/call","{\"name\":\"oriens_get_context\",\"arguments\":{}}",200)).path("result");
   assertThat(denied.path("isError").asBoolean()).isTrue();assertThat(denied.has("structuredContent")).isFalse();
   assertThat(denied.toString()).contains("INTERNAL_ERROR").doesNotContain("synthetic audit unavailable","insert into","Teste MCP");
  }finally{db.execute("drop trigger mcp_test_audit_failure on mcp_audit_events");db.execute("drop function mcp_test_audit_failure()");}
 }
 @Test @EnabledIfEnvironmentVariable(named="MCP_CLIENT_PROOF",matches="1")
 void actualClientsWithoutInference()throws Exception{
  var command=new ProcessBuilder("python3","../../scripts/mcp-account/client_proof.py");
  proofSession(command);command.environment().put("MCP_PROOF_ISSUER",properties.base());
  command.environment().put("MCP_PROOF_FRONTEND",properties.frontend().toString());
  var process=command.redirectErrorStream(true).start();
  try {
   assertThat(process.waitFor(150,TimeUnit.SECONDS)).isTrue();
   String output=new String(process.getInputStream().readAllBytes(),StandardCharsets.UTF_8);
   assertThat(process.exitValue()).withFailMessage("CLI proof failed: %s",output).isZero();
   var evidence=json.readTree(java.nio.file.Path.of("target/mcp-client-proof.json").toFile());
   assertThat(evidence.path("codex").path("toolCall").asBoolean()).isTrue();
   if("1".equals(System.getenv("MCP_P2_PROOF"))) {
    assertThat(evidence.path("codex").path("domainReplay").asBoolean()).isTrue();
    assertThat(evidence.path("claude").path("domainToolCall").asBoolean()).isTrue();
    assertThat(db.queryForObject("select count(*) from tasks where user_id=? and title='Tarefa sintética via cliente P2'",Long.class,owner)).isEqualTo(2);
   }
   assertThat(db.queryForObject("select count(*) from mcp_audit_events a join mcp_connections c on a.connection_id=c.id where c.user_id=? and c.name='CLI sintético' and a.action='oriens_get_context' and a.result='SUCCESS'",Long.class,owner)).isPositive();
  } finally {if(process.isAlive())process.destroyForcibly();}
 }
 @Autowired McpMaintenance maintenance;
 @Test void retentionDoesNotEraseLiveRefreshTombstones()throws Exception{
  var tokens=grant(Set.of("mcp:context","offline_access"));var d=authorizations.authenticate(tokens.path("access_token").asText(),properties);
  refresh(tokens.path("refresh_token").asText(),200);
  db.update("update mcp_audit_events set occurred_at=now()-interval '91 days' where connection_id=?",d.connectionId());
  maintenance.cleanup();assertThat(db.queryForObject("select count(*) from mcp_audit_events where connection_id=?",Long.class,d.connectionId())).isZero();
  assertThat(db.queryForObject("select count(*) from mcp_oauth_token_lookup where token_hash=? and consumed",Long.class,McpAuthorizations.hash(tokens.path("refresh_token").asText()))).isEqualTo(1);
 }
 @Autowired org.springframework.core.env.Environment environment;
 @Test void restartAndSecondInstanceShareAuthorizationAndRevocation()throws Exception{
  var tokens=grant(Set.of("mcp:context","offline_access"));String token=tokens.path("access_token").asText();
  var delegated=authorizations.authenticate(token,properties);
  var openbotFlow = begin(Set.of("mcp:context"), OPENBOT);
  String openbotToken = exchange(openbotFlow, approve(openbotFlow, Set.of("mcp:context"), Set.of())).path("access_token").asText();
  Map<String,Object> settings=new HashMap<>();
  for(String key:List.of("ORIENS_ATTACHMENT_SIGNING_SECRET","spring.datasource.url","spring.datasource.username","spring.datasource.password","oriens.mcp.enabled","oriens.mcp.issuer","oriens.mcp.frontend","oriens.mcp.encryption-password","oriens.mcp.encryption-salt","oriens.mcp.codex-redirects","oriens.mcp.claude-redirects"))settings.put(key,environment.getRequiredProperty(key));
  settings.put("server.port",0);settings.put("management.server.port",0);settings.put("spring.jpa.hibernate.ddl-auto","validate");settings.put("spring.jpa.open-in-view",false);settings.put("spring.main.banner-mode","off");
  settings.put("oriens.mcp.openbot-enabled", false);
  // Independent full application instances: deterministic client registration and key survive restart.
  try(var second=new org.springframework.boot.builder.SpringApplicationBuilder(App.class).properties(settings).run()){
   var fresh=second.getBean(McpAuthorizations.class);assertThat(fresh.authenticate(token,properties).userId()).isEqualTo(owner);
   var clients = second.getBean(org.springframework.security.oauth2.server.authorization.client.RegisteredClientRepository.class);
   assertThat(clients.findByClientId(OPENBOT)).isNull();
   assertThatThrownBy(() -> fresh.authenticate(openbotToken, properties))
       .isInstanceOf(com.oriens.oriens_api.exception.WorkDomainException.class);
   var c=store.find(delegated.connectionId(),false);store.revoke(owner,c.id(),c.version());
   assertThatThrownBy(()->fresh.authenticate(token,properties)).isInstanceOf(com.oriens.oriens_api.exception.WorkDomainException.class);
  }
  try(var restarted=new org.springframework.boot.builder.SpringApplicationBuilder(App.class).properties(settings).run()){
   assertThatThrownBy(()->restarted.getBean(McpAuthorizations.class).authenticate(token,properties)).isInstanceOf(com.oriens.oriens_api.exception.WorkDomainException.class);
   refresh(tokens.path("refresh_token").asText(),400);
  }
 }
 @Test void loginMetadataAndRevocationOfRetiredToken()throws Exception{
  var user=users.findById(owner).orElseThrow();
  mvc.perform(post("/api/v1/auth/login").with(SignedIn.csrf()).contentType("application/json").content(str(Map.of("email",user.getEmail(),"password","synthetic-password"))))
    .andExpect(status().isOk()).andExpect(header().doesNotExist("Authorization"));
  var metadata=body(mvc.perform(get("/.well-known/oauth-authorization-server")).andExpect(status().isOk()).andReturn());
  assertThat(metadata.path("issuer").asText()).isEqualTo(properties.base());assertThat(metadata.has("registration_endpoint")).isFalse();
  assertThat(metadata.path("grant_types_supported")).hasSize(2);assertThat(metadata.path("code_challenge_methods_supported").toString()).isEqualTo("[\"S256\"]");
  var token=grant(Set.of("mcp:context","offline_access"));var next=body(refresh(token.path("refresh_token").asText(),200));
  mvc.perform(post("/oauth2/revoke").contentType("application/x-www-form-urlencoded").param("client_id","oriens-codex").param("token",token.path("access_token").asText())).andExpect(status().isOk());
  rpc("Bearer "+next.path("access_token").asText(),"tools/list","{}",200);
  mvc.perform(post("/oauth2/revoke").contentType("application/x-www-form-urlencoded").param("client_id","oriens-codex").param("token",next.path("refresh_token").asText())).andExpect(status().isOk());
  rpc("Bearer "+next.path("access_token").asText(),"tools/list","{}",401);
 }
 @Test void everyEnabledMcpChainDeniesFramingWithoutChangingTheFlow()throws Exception{
  org.springframework.test.web.servlet.ResultMatcher denied=result->{
   header().string("X-Frame-Options","DENY").match(result);
   header().string("Content-Security-Policy","frame-ancestors 'none'").match(result);
  };
  mvc.perform(get("/.well-known/oauth-authorization-server")).andExpect(status().isOk()).andExpect(denied);
  String verifier="synthetic-verifier-0123456789-abcdefghijklmnopqrstuvwxyz-0123456789";
  String challenge=Base64.getUrlEncoder().withoutPadding().encodeToString(MessageDigest.getInstance("SHA-256").digest(verifier.getBytes(StandardCharsets.US_ASCII)));
  mvc.perform(authorize(Set.of("mcp:context"),"oriens-codex","http://127.0.0.1:54321/callback",challenge)).andExpect(status().is3xxRedirection()).andExpect(denied);
  mvc.perform(post("/oauth2/token").contentType("application/x-www-form-urlencoded").param("client_id","oriens-codex").param("grant_type","authorization_code")
      .param("resource",properties.resource()).param("redirect_uri","http://127.0.0.1:54321/callback").param("code_verifier",verifier).param("code","synthetic-unknown-code"))
    .andExpect(status().isBadRequest()).andExpect(denied);
  mvc.perform(post("/oauth2/token").contentType("application/x-www-form-urlencoded").param("client_id","oriens-codex").param("grant_type","authorization_code")
      .param("resource","https://other.example.invalid/mcp"))
    .andExpect(status().isBadRequest()).andExpect(jsonPath("$.error").value("invalid_target")).andExpect(denied);
  mvc.perform(get("/oauth2/authorize").queryParam("padding","a".repeat(8200))).andExpect(status().isPayloadTooLarge()).andExpect(denied);
  mvc.perform(get("/.well-known/oauth-protected-resource/mcp")).andExpect(status().isOk()).andExpect(denied);
  mvc.perform(post("/mcp").contentType("application/json").content("{}")).andExpect(status().isUnauthorized()).andExpect(denied);
  var token=grant(Set.of("mcp:context"));
  var listed=rpc("Bearer "+token.path("access_token").asText(),"tools/list","{}",200);
  assertThat(listed.getResponse().getHeader("X-Frame-Options")).isEqualTo("DENY");
  assertThat(listed.getResponse().getHeader("Content-Security-Policy")).isEqualTo("frame-ancestors 'none'");
 }
 @Test @EnabledIfEnvironmentVariable(named="MCP_BROWSER_PROOF",matches="1")
 void realBrowserCrossOriginBridge()throws Exception{
  var command=new ProcessBuilder("node","../../scripts/mcp-account/browser_proof.mjs");
  proofSession(command);command.environment().put("MCP_PROOF_ISSUER",properties.base());command.environment().put("MCP_PROOF_FRONTEND",properties.frontend().toString());
  var process=command.redirectErrorStream(true).start();
  try{assertThat(process.waitFor(60,TimeUnit.SECONDS)).isTrue();String output=new String(process.getInputStream().readAllBytes(),StandardCharsets.UTF_8);assertThat(process.exitValue()).withFailMessage("Browser proof failed: %s",output).isZero();}
  finally{if(process.isAlive())process.destroyForcibly();}
 }
 @Test void concurrentPermissionEditsHaveExactlyOneWinner()throws Exception{
  var c=store.create(owner,"oriens-codex","Before",Set.of("mcp:context"),Set.of(),false);var start=new CountDownLatch(1);var pool=Executors.newFixedThreadPool(2);
  try{
   Callable<String> edit=()->{start.await();try{store.patch(owner,c.id(),c.version(),"Edited",null,null,null);return "SUCCESS";}catch(com.oriens.oriens_api.exception.WorkDomainException e){return e.getCode();}};
   var a=pool.submit(edit);var b=pool.submit(edit);start.countDown();assertThat(List.of(a.get(5,TimeUnit.SECONDS),b.get(5,TimeUnit.SECONDS))).containsExactlyInAnyOrder("SUCCESS","VERSION_CONFLICT");
   assertThat(store.find(c.id(),false).version()).isEqualTo(1);
  }finally{pool.shutdownNow();}
 }
 @Test void deletionRemovesAllowlistWithoutNewPolicyAndAccountCredentials()throws Exception{
  Long project=db.queryForObject("insert into project(user_id,title,mode) values(?,'Synthetic allowlist','SIMPLE') returning id",Long.class,owner);
  var c=store.create(owner,"oriens-codex","Allowlist",Set.of("mcp:context","projects:read"),Set.of(project),false);
  db.update("delete from project where id=?",project);var after=store.find(c.id(),false);
  assertThat(after.allowedProjectIds()).isEmpty();assertThat(after.policyRevision()).isEqualTo(c.policyRevision());
  var token=grant(Set.of("mcp:context","offline_access"));accounts.deleteUser(owner);
  assertThat(db.queryForObject("select count(*) from mcp_connections where user_id=?",Long.class,owner)).isZero();
  rpc("Bearer "+token.path("access_token").asText(),"tools/list","{}",401);
 }
 @Test void declinedExpiredAndExpandedConsentNeverCreatesGrant()throws Exception{
  var flow=begin(Set.of("mcp:context"),"oriens-codex");
  String endpoint="/api/v1/integrations/mcp/authorization-requests/"+flow.id;
  mvc.perform(post(endpoint+"/decision").cookie(flow.cookie).with(session).header("Origin",properties.frontend().toString()).contentType("application/json")
   .content(str(Map.of("version",0,"approve",true,"name","Forbidden expansion","scopes",Set.of("mcp:context","finance:read"),"allowedProjectIds",Set.of(),"allowStandaloneTasks",false)))).andExpect(status().isBadRequest());
  var declined=body(mvc.perform(post(endpoint+"/decision").cookie(flow.cookie).with(session).header("Origin",properties.frontend().toString()).contentType("application/json")
   .content("{\"version\":0,\"approve\":false}")).andExpect(status().isOk()).andReturn());
  assertThat(declined.path("redirectUrl").asText()).contains("error=access_denied");
  var expired=begin(Set.of("mcp:context"),"oriens-codex");db.update("update mcp_authorization_flows set expires_at=now()-interval '1 second' where id=?",expired.id);
  mvc.perform(get("/api/v1/integrations/mcp/authorization-requests/"+expired.id).cookie(expired.cookie).with(session)).andExpect(status().isNotFound());
  assertThat(db.queryForObject("select count(*) from mcp_connections where user_id=?",Long.class,owner)).isZero();
 }
 /** ADR 024, on the real server: MockMvc has no Tomcat to name the request. The SDK runs the tool on another thread. */
 @Test void protocolResponsesAndToolResultsCarryTheRequestIdentifier()throws Exception{
  String bearer="Bearer "+grant(Set.of("mcp:context")).path("access_token").asText(),forged=UUID.randomUUID().toString();
  String call="{\"jsonrpc\":\"2.0\",\"id\":1,\"method\":\"tools/call\",\"params\":{\"name\":\"oriens_get_context\",\"arguments\":{}}}";
  var tool=protocol("/mcp",call,200,"Authorization",bearer,"Content-Type","application/json","Accept","application/json, text/event-stream","X-Request-Id",forged);
  String id=tool.headers().firstValue("X-Request-Id").orElseThrow();
  assertThat(id).isNotEqualTo(forged);
  assertThat(json.readTree(tool.body()).at("/result/structuredContent/requestId").asText()).isEqualTo(id);
  assertThat(db.queryForList("select action from mcp_audit_events where request_id=?::uuid",String.class,id)).containsExactly("oriens_get_context");
  protocol("/mcp",call,401,"Content-Type","application/json");
  protocol("/mcp",call,403,"Origin","https://untrusted.example.invalid");
  // sendError dispatches to /error, where the session chain answers 401: still under the identifier of the request.
  var refused=protocol("/mcp"," ".repeat(262145),401,"Authorization",bearer);
  assertThat(json.readTree(refused.body()).path("traceId").asText()).isEqualTo(refused.headers().firstValue("X-Request-Id").orElseThrow());
  protocol("/oauth2/token","grant_type=refresh_token",400,"Content-Type","application/x-www-form-urlencoded");
  protocol("/oauth2/token","client_id=unknown&grant_type=refresh_token&refresh_token=x&resource="+URLEncoder.encode(properties.resource(),StandardCharsets.UTF_8),401,"Content-Type","application/x-www-form-urlencoded");
 }
 private java.net.http.HttpResponse<String> protocol(String path,String body,int status,String...headers)throws Exception{
  var request=java.net.http.HttpRequest.newBuilder(URI.create(properties.base()+path)).POST(java.net.http.HttpRequest.BodyPublishers.ofString(body));
  if(headers.length>0)request.headers(headers);
  var response=java.net.http.HttpClient.newHttpClient().send(request.build(),java.net.http.HttpResponse.BodyHandlers.ofString());
  assertThat(response.statusCode()).as(path+" "+response.body()).isEqualTo(status);
  assertThat(response.headers().allValues("X-Request-Id")).as(path).hasSize(1);
  return response;
 }
}
