package com.oriens.oriens_api.configuration;

import org.springframework.boot.tomcat.ConfigurableTomcatWebServerFactory;
import org.springframework.boot.web.server.WebServerFactoryCustomizer;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

/** Applies to the public port only: the management port has its own server, which keeps no request identifier. */
@Configuration(proxyBeanMethods = false)
public class RequestIdConfiguration {
    @Bean
    WebServerFactoryCustomizer<ConfigurableTomcatWebServerFactory> requestIdValve() {
        return factory -> factory.addEngineValves(new RequestIdValve());
    }
}
