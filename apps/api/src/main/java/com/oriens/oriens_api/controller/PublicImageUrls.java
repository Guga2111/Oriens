package com.oriens.oriens_api.controller;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;
import org.springframework.web.servlet.support.ServletUriComponentsBuilder;

/**
 * Browser URL of an uploaded picture served by MvcConfig, stored in the database. Pictures stay outside the versioned
 * API: Nginx publishes them under a prefix it strips, which the current request cannot tell and the profile configures.
 */
@Component
public class PublicImageUrls {
    private final String prefix;

    public PublicImageUrls(@Value("${file.picture-public-prefix:}") String prefix) { this.prefix = prefix; }

    public String profilePicture(String filename) { return url("/profile-pictures/", filename); }

    public String projectPicture(String filename) { return url("/projects-pictures/", filename); }

    private String url(String directory, String filename) {
        return ServletUriComponentsBuilder.fromCurrentContextPath().path(prefix).path(directory).path(filename).toUriString();
    }
}
