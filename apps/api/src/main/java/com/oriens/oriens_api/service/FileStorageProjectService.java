package com.oriens.oriens_api.service;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.nio.file.StandardCopyOption;
import java.util.UUID;

@Service
public class FileStorageProjectService {

    private final Path fileStorageLocation;

    public FileStorageProjectService (@Value("${file.upload-project-dir}") String uploadDir) throws IOException {
        this.fileStorageLocation = Paths.get(uploadDir).toAbsolutePath().normalize();
        Files.createDirectories(this.fileStorageLocation);
    }

    public void discard(String filename) throws IOException {
        Path file = fileStorageLocation.resolve(filename).normalize();
        if (!file.getParent().equals(fileStorageLocation)) throw new IOException("Invalid path");
        Files.deleteIfExists(file);
    }

    /** Removes every picture ever stored for this project. */
    public void deleteAllOf(long projectId) throws IOException {
        ImageUploads.deleteAllOf(fileStorageLocation, projectId);
    }

    public String storeFile (MultipartFile file, Long userId) throws IOException {
        String fileExtension = ImageUploads.extension(file, ImageUploads.MAX_BYTES, "projectImage");
        String fileName = userId + "_" + UUID.randomUUID().toString() + fileExtension;

        Path targetLocation = this.fileStorageLocation.resolve(fileName);
        Files.copy(file.getInputStream(), targetLocation, StandardCopyOption.REPLACE_EXISTING);

        return fileName;
    }
}
