package com.oriens.oriens_api.contract;

import java.nio.file.Files;
import java.nio.file.Path;

/** Locates docs/contracts/openapi.json from the repository root, whatever directory the tests start in. */
public final class ContractFile {
    private ContractFile() {}

    public static Path path() {
        for (Path dir = Path.of("").toAbsolutePath(); dir != null; dir = dir.getParent()) {
            if (Files.isDirectory(dir.resolve("docs/contracts"))) return dir.resolve("docs/contracts/openapi.json");
        }
        throw new IllegalStateException("docs/contracts not found above " + Path.of("").toAbsolutePath());
    }
}
