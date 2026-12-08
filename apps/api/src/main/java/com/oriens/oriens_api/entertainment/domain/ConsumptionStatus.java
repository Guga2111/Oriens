package com.oriens.oriens_api.entertainment.domain;

/** State of a consumption cycle; an entry shows the state of its latest cycle, or PLANNED without one. */
public enum ConsumptionStatus {
    PLANNED, IN_PROGRESS, COMPLETED, DROPPED;

    /** COMPLETED and DROPPED close the cycle and carry the finish date. */
    public boolean ended() { return this == COMPLETED || this == DROPPED; }
}
