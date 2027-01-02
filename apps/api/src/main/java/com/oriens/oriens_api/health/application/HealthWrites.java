package com.oriens.oriens_api.health.application;

import com.oriens.oriens_api.exception.WorkDomainException;
import com.oriens.oriens_api.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

/** How every Health write starts: the account locked and the version that the person read still current. */
@Component
@RequiredArgsConstructor
class HealthWrites {
    private final UserRepository users;

    /** Makes the Health writes of the account wait for one another; the caller's transaction holds the lock. */
    void lock(Long owner) {
        if (users.lockWrites(owner).isEmpty())
            throw new WorkDomainException("UNAUTHENTICATED", null, "Entre novamente para continuar.");
    }

    static void checkVersion(long current, long expected) {
        if (current != expected) throw new WorkDomainException("VERSION_CONFLICT", "version", "Os dados mudaram. Recarregue antes de salvar.");
    }
}
