package com.oriens.oriens_api;

import jakarta.annotation.PostConstruct;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.context.annotation.Bean;
import org.springframework.scheduling.annotation.EnableScheduling;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;

import java.util.TimeZone;

@EnableScheduling
@SpringBootApplication
public class OriensApiApplication {

	private static final Logger log = LoggerFactory.getLogger(OriensApiApplication.class);

	@PostConstruct
	public void init() {
		TimeZone.setDefault(TimeZone.getTimeZone("America/Recife"));
		log.info("Default time zone set to {}", TimeZone.getDefault().getID());
	}

	public static void main(String[] args) {
		SpringApplication.run(OriensApiApplication.class, args);
	}

	@Bean
	public BCryptPasswordEncoder bCryptPasswordEncoder() {
		return new BCryptPasswordEncoder();
	}

}
