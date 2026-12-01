package com.oriens.oriens_api.entity.dto;

import com.oriens.oriens_api.entity.enums.Priority;
import com.oriens.oriens_api.entity.enums.TicketStatus;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import lombok.*;

import java.time.LocalDateTime;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Getter
@Setter
public class SupportTicketDTO {

    private Long id;
    @NotBlank(message = "Assunto é obrigatório")
    @Size(max = 255, message = "Assunto deve ter até 255 caracteres")
    private String subject;
    @NotBlank(message = "Mensagem é obrigatória")
    private String message;
    private String userEmail;
    private TicketStatus status;
    private Priority priority;
    private LocalDateTime createdAt;
    private LocalDateTime updatedAt;
}
