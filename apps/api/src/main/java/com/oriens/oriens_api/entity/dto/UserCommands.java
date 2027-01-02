package com.oriens.oriens_api.entity.dto;

import com.oriens.oriens_api.entity.dto.work.PatchFields;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

/** Request bodies of the account endpoints. Field names match the JSON the client already sends. */
public final class UserCommands {
    /** E.164, the format of every phone number of an account. */
    public static final String PHONE_NUMBER = "\\+[1-9][0-9]{1,14}";
    public static final String PHONE_NUMBER_MESSAGE = "Informe o telefone com código do país, como +5581999999999.";

    private UserCommands() {}

    public record Register(
        @NotBlank(message = "Nome é obrigatório") @Size(min = 1, max = 255, message = "Nome deve ter até 255 caracteres") String name,
        @NotBlank(message = "E-mail é obrigatório") @Size(min = 1, max = 255, message = "E-mail deve ter até 255 caracteres")
        @Email(message = "Informe um e-mail válido, como nome@exemplo.com.") String email,
        @NotBlank(message = "Senha é obrigatória") String password,
        @Pattern(regexp = PHONE_NUMBER, message = PHONE_NUMBER_MESSAGE) String phoneNumber) {}

    /** PATCH body: an absent phoneNumber is rejected, an explicit null clears it. */
    public static final class PhoneNumberChange extends PatchFields {
        private String phoneNumber;
        public String getPhoneNumber() { return phoneNumber; }
        public void setPhoneNumber(String phoneNumber) { this.phoneNumber = phoneNumber; supplied("phoneNumber"); }
    }
}
