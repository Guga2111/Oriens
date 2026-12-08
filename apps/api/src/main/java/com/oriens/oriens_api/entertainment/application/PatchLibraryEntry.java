package com.oriens.oriens_api.entertainment.application;

import com.oriens.oriens_api.entertainment.domain.CompletionType;
import com.oriens.oriens_api.entertainment.domain.ConsumptionStatus;
import com.oriens.oriens_api.entity.dto.work.PatchFields;
import io.swagger.v3.oas.annotations.media.Schema;

/** Entry preferences and state; {@code completionType} only goes with {@code status: COMPLETED} of a game. */
@Schema(name = "EntertainmentPatchLibraryEntry")
public class PatchLibraryEntry extends PatchFields {
    private Boolean favorite;
    public Boolean getFavorite() { return favorite; }
    public void setFavorite(Boolean value) { supplied("favorite"); favorite = value; }

    private Boolean pinned;
    public Boolean getPinned() { return pinned; }
    public void setPinned(Boolean value) { supplied("pinned"); pinned = value; }

    private ConsumptionStatus status;
    public ConsumptionStatus getStatus() { return status; }
    public void setStatus(ConsumptionStatus value) { supplied("status"); status = value; }

    private CompletionType completionType;
    public CompletionType getCompletionType() { return completionType; }
    public void setCompletionType(CompletionType value) { supplied("completionType"); completionType = value; }
}
