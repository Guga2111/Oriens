package com.oriens.oriens_api.mcp;

import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;
import java.util.List;
import java.util.Map;
import java.util.TreeSet;

/** OAuth protected-resource metadata. RFC 9728 fixes its path at the site root, outside the API prefix. */
@RestController
@ConditionalOnProperty(name = "oriens.mcp.enabled", havingValue = "true")
public class McpMetadataController {
    private final McpProperties props;

    public McpMetadataController(McpProperties props) { this.props = props; }

    @GetMapping({"/.well-known/oauth-protected-resource", "/.well-known/oauth-protected-resource/mcp"})
    public Map<String, Object> resource() {
        return Map.of("resource", props.resource(), "authorization_servers", List.of(props.base()),
            "scopes_supported", new TreeSet<>(McpScopes.ALL), "bearer_methods_supported", List.of("header"));
    }
}
