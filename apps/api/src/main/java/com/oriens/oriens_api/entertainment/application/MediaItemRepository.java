package com.oriens.oriens_api.entertainment.application;

import com.oriens.oriens_api.entertainment.domain.MediaItem;
import org.springframework.data.jpa.repository.JpaRepository;

public interface MediaItemRepository extends JpaRepository<MediaItem, Long> {}
