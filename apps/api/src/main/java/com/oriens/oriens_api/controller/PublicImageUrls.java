package com.oriens.oriens_api.controller;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;
import org.springframework.web.servlet.support.ServletUriComponentsBuilder;

/**
 * Browser URL of an uploaded picture served by MvcConfig. Nginx strips the public API prefix before the request
 * gets here, so the current request cannot tell it and the profile configures it.
 */
@Component
public class PublicImageUrls {
    private final String prefix;

    public PublicImageUrls(@Value("${file.task-download-public-prefix:}") String prefix) { this.prefix = prefix; }

    public String profilePicture(String filename) { return url("/profile-pictures/", filename); }

    public String projectPicture(String filename) { return ServletUriComponentsBuilder.fromCurrentContextPath().path("/projects-pictures/").path(filename).toUriString(); }

    private String url(String directory, String filename) {
        return ServletUriComponentsBuilder.fromCurrentContextPath().path(prefix).path(directory).path(filename).toUriString();
    }
}
