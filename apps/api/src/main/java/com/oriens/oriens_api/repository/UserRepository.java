package com.oriens.oriens_api.repository;

import com.oriens.oriens_api.entity.User;
import com.oriens.oriens_api.entity.dto.UserRoleTotals;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.CrudRepository;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;

public interface UserRepository extends CrudRepository<User, Long> {
    Optional<User> findByEmail(String email);

    Page<User> findAll(Pageable pageable);

    /** One statement, so the total always matches the roles. */
    @Query("""
        select new com.oriens.oriens_api.entity.dto.UserRoleTotals(count(u),
            count(case when u.role = 'USER' then 1 end), count(case when u.role = 'ADMIN' then 1 end))
        from User u""")
    UserRoleTotals countByRole();

    /**
     * Serializes the writes of one account, as WorkCreationService does. FOR NO KEY UPDATE leaves the foreign key checks of
     * other transactions free. Empty when the account no longer exists.
     */
    @Query(value = "select id from users where id = :id for no key update", nativeQuery = true)
    Optional<Long> lockWrites(@Param("id") Long id);

    /**
     * Locks every administrator, always in the same order, so demotions run one at a time. A demotion that waited reads the
     * roles the previous one committed.
     */
    @Query(value = "select id from users where role = 'ADMIN' order by id for no key update", nativeQuery = true)
    List<Long> lockAdmins();
}
