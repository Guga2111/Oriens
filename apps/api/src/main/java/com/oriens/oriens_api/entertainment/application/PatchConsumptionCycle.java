package com.oriens.oriens_api.entertainment.application;

import com.oriens.oriens_api.entertainment.domain.CompletionType;
import com.oriens.oriens_api.entity.dto.work.PatchFields;
import io.swagger.v3.oas.annotations.media.Schema;

import java.time.LocalDate;

/** Editable fields of a cycle; an explicit null clears rating, notes, platform, dates and total pages. */
@Schema(name = "EntertainmentPatchConsumptionCycle")
public class PatchConsumptionCycle extends PatchFields {
    private Integer rating;
    public Integer getRating() { return rating; }
    public void setRating(Integer value) { supplied("rating"); rating = value; }

    private String notes;
    public String getNotes() { return notes; }
    public void setNotes(String value) { supplied("notes"); notes = value; }

    private String platform;
    public String getPlatform() { return platform; }
    public void setPlatform(String value) { supplied("platform"); platform = value; }

    private LocalDate startedOn;
    public LocalDate getStartedOn() { return startedOn; }
    public void setStartedOn(LocalDate value) { supplied("startedOn"); startedOn = value; }

    private LocalDate finishedOn;
    public LocalDate getFinishedOn() { return finishedOn; }
    public void setFinishedOn(LocalDate value) { supplied("finishedOn"); finishedOn = value; }

    private Integer totalPages;
    public Integer getTotalPages() { return totalPages; }
    public void setTotalPages(Integer value) { supplied("totalPages"); totalPages = value; }

    private CompletionType completionType;
    public CompletionType getCompletionType() { return completionType; }
    public void setCompletionType(CompletionType value) { supplied("completionType"); completionType = value; }
}
