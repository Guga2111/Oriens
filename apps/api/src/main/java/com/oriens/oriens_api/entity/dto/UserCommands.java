package com.oriens.oriens_api.entity.dto;

import com.oriens.oriens_api.entity.dto.work.PatchFields;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

/** Request bodies of the account endpoints. Field names match the JSON the client already sends. */
public final class UserCommands {
    private UserCommands() {}

    public record Register(
        @NotBlank(message = "Nome é obrigatório") @Size(min = 1, max = 255, message = "Nome deve ter até 255 caracteres") String name,
        @NotBlank(message = "E-mail é obrigatório") @Size(min = 1, max = 255, message = "E-mail deve ter até 255 caracteres") String email,
        @NotBlank(message = "Senha é obrigatória") String password,
        String phoneNumber) {}

    /** PATCH body: an absent phoneNumber is rejected, an explicit null clears it. */
    public static final class PhoneNumberChange extends PatchFields {
        private String phoneNumber;
        public String getPhoneNumber() { return phoneNumber; }
        public void setPhoneNumber(String phoneNumber) { this.phoneNumber = phoneNumber; supplied("phoneNumber"); }
    }
}
