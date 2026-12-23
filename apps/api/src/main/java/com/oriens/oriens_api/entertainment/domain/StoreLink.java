package com.oriens.oriens_api.entertainment.domain;

import io.swagger.v3.oas.annotations.media.Schema;

/** A game's page at a store, exactly as the source gives it. */
@Schema(name = "EntertainmentStoreLink")
public record StoreLink(GameStore store, String url) {}
