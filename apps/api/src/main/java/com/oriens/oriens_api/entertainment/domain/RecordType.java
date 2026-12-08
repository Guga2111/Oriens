package com.oriens.oriens_api.entertainment.domain;

/** Kind of a consumption record; the database CHECK fixes the fields each kind carries. */
public enum RecordType {
    EPISODE, GAME_SESSION, READING_SESSION, WATCH, STATUS, RATING;

    /** Progress records feed the recalculation and can be removed; STATUS and RATING are the cycle's own trail. */
    public boolean progress() { return this != STATUS && this != RATING; }
}
