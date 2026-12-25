package com.oriens.oriens_api.security;

import com.oriens.oriens_api.mcp.McpSecurity;
import com.oriens.oriens_api.support.WebSessionStubs;
import org.springframework.test.web.servlet.request.RequestPostProcessor;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultMatcher;
import org.springframework.web.bind.annotation.*;
import static com.oriens.oriens_api.support.SignedIn.as;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@WebMvcTest(controllers=McpDisabledSecurityTest.Probe.class,properties={
 "oriens.mcp.enabled=false"})
@Import({McpDisabledSecurityTest.Probe.class,SecurityConfig.class,WebSessionStubs.class,McpSecurity.class,com.oriens.oriens_api.CorsConfig.class})
class McpDisabledSecurityTest {
 @RestController static class Probe {
  @GetMapping("/ordinary-proof") String ordinary(){return "ok";}
  @GetMapping("/mcp") String reserved(){return "unreachable";}
 }
 @Autowired MockMvc mvc;
 static final RequestPostProcessor SIGNED_IN=as("synthetic@example.invalid","USER");
 @Test void disabledMcpNeverFallsThroughToTheWebChainAndNeedsNoMcpSecret()throws Exception{
  mvc.perform(get("/api/v1/ordinary-proof").with(SIGNED_IN)).andExpect(status().isOk());
  mvc.perform(get("/api/v1/ordinary-proof")).andExpect(status().isUnauthorized());
  // The web session never reaches the protocol chains (SessionAuthPostgresTest), so they are probed without it.
  mvc.perform(get("/mcp")).andExpect(status().isNotFound());
  mvc.perform(get("/oauth2/authorize")).andExpect(status().isNotFound());
  // The management routes answer an API error; the protocol routes keep an empty body.
  mvc.perform(get("/mcp")).andExpect(content().string(""));
  mvc.perform(get("/api/v1/integrations/mcp/connections")).andExpect(status().isNotFound())
    .andExpect(content().contentType("application/problem+json")).andExpect(jsonPath("$.code").value("NOT_FOUND"));
 }
 static ResultMatcher framingDenied(){
  return result->{
   header().string("X-Frame-Options","DENY").match(result);
   header().string("Content-Security-Policy","frame-ancestors 'none'").match(result);
  };
 }
 @Test void restAndDisabledMcpChainsDenyFraming()throws Exception{
  mvc.perform(post("/api/v1/auth/login").contentType("application/json").content("{\"email\":\"synthetic@example.invalid\",\"password\":\"wrong\"}"))
    .andExpect(status().isForbidden()).andExpect(framingDenied());
  mvc.perform(get("/api/v1/ordinary-proof")).andExpect(status().isUnauthorized()).andExpect(framingDenied());
  mvc.perform(get("/api/v1/missing-proof").with(SIGNED_IN)).andExpect(status().isNotFound()).andExpect(framingDenied());
  mvc.perform(get("/mcp")).andExpect(status().isNotFound()).andExpect(framingDenied());
  mvc.perform(get("/oauth2/authorize")).andExpect(status().isNotFound()).andExpect(framingDenied());
 }
 @Test void disabledMcpIsReadableByTheTrustedFrontendWithoutAllowingOtherOrigins()throws Exception{
  mvc.perform(options("/api/v1/integrations/mcp/setup").param("client","claude-code")
      .header("Origin","http://localhost:5173").header("Access-Control-Request-Method","GET")
      .header("Access-Control-Request-Headers","authorization"))
    .andExpect(status().isOk()).andExpect(header().string("Access-Control-Allow-Origin","http://localhost:5173"))
    .andExpect(header().string("Access-Control-Allow-Headers","authorization"));
  mvc.perform(get("/api/v1/integrations/mcp/setup").param("client","claude-code").header("Origin","http://localhost:5173"))
    .andExpect(status().isNotFound()).andExpect(header().string("Access-Control-Allow-Origin","http://localhost:5173"));
  mvc.perform(options("/api/v1/integrations/mcp/setup").header("Origin","https://untrusted.example.invalid")
      .header("Access-Control-Request-Method","GET").header("Access-Control-Request-Headers","authorization"))
    .andExpect(status().isForbidden()).andExpect(header().doesNotExist("Access-Control-Allow-Origin"));
 }
}
