package com.oriens.oriens_api.security;

import com.oriens.oriens_api.controller.TaskAttachmentController;
import com.oriens.oriens_api.mcp.McpSecurity;
import com.oriens.oriens_api.security.manager.CustomAuthManager;
import com.oriens.oriens_api.service.TaskAttachmentService;
import com.oriens.oriens_api.service.UserServiceImpl;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.core.io.FileSystemResource;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.UUID;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@WebMvcTest(controllers=TaskAttachmentController.class,properties={
 "JWT_SECRET=synthetic-attachment-framing-test-only-0123456789-abcdefghijklmnopqrstuvwxyz",
 "oriens.mcp.enabled=false"})
@Import({SecurityConfig.class,JwtConfiguration.class,McpSecurity.class,com.oriens.oriens_api.CorsConfig.class})
class TaskAttachmentFramingTest {
 @MockitoBean TaskAttachmentService attachments;@MockitoBean WorkOwner owner;
 @MockitoBean CustomAuthManager manager;@MockitoBean UserServiceImpl users;
 @Autowired MockMvc mvc;
 @Test void attachmentDownloadKeepsItsSandboxAndDeniesFraming(@TempDir Path dir)throws Exception{
  Path file=Files.write(dir.resolve("synthetic.png"),new byte[]{1,2,3});
  when(attachments.download(anyLong(),anyLong(),any(UUID.class),anyLong(),any()))
    .thenReturn(new TaskAttachmentService.Download(new FileSystemResource(file),"image/png"));
  mvc.perform(get("/task/attachments/content/1/"+UUID.randomUUID()).param("owner","1").param("expires","1").param("signature","synthetic"))
    .andExpect(status().isOk())
    .andExpect(header().string("Content-Security-Policy","default-src 'none'; sandbox; frame-ancestors 'none'"))
    .andExpect(header().string("X-Frame-Options","DENY"));
 }
}
