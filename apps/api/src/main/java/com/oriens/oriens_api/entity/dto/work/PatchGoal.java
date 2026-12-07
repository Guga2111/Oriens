package com.oriens.oriens_api.entity.dto.work;

import com.oriens.oriens_api.entity.enums.ObjectiveStatus;

import java.time.LocalDate;

public class PatchGoal extends PatchFields {
    private Long version;
    public Long getVersion() { return version; }
    public void setVersion(Long value) { supplied("version"); version = value; }

    private String title;
    public String getTitle() { return title; }
    public void setTitle(String value) { supplied("title"); title = value; }

    private String description;
    public String getDescription() { return description; }
    public void setDescription(String value) { supplied("description"); description = value; }

    private String completionCriteria;
    public String getCompletionCriteria() { return completionCriteria; }
    public void setCompletionCriteria(String value) { supplied("completionCriteria"); completionCriteria = value; }

    private String category;
    public String getCategory() { return category; }
    public void setCategory(String value) { supplied("category"); category = value; }

    private String icon;
    public String getIcon() { return icon; }
    public void setIcon(String value) { supplied("icon"); icon = value; }

    private LocalDate startDate;
    public LocalDate getStartDate() { return startDate; }
    public void setStartDate(LocalDate value) { supplied("startDate"); startDate = value; }

    private LocalDate dueDate;
    public LocalDate getDueDate() { return dueDate; }
    public void setDueDate(LocalDate value) { supplied("dueDate"); dueDate = value; }

    private ObjectiveStatus status;
    public ObjectiveStatus getStatus() { return status; }
    public void setStatus(ObjectiveStatus value) { supplied("status"); status = value; }
}
