package com.ssafy.synapse.domain.user.service;

import com.ssafy.synapse.global.exception.BusinessException;
import com.ssafy.synapse.global.exception.ErrorCode;
import jakarta.mail.internet.MimeMessage;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.mail.javamail.MimeMessageHelper;
import org.springframework.stereotype.Service;

@Service
@RequiredArgsConstructor
public class MailService {

    private final JavaMailSender mailSender;

    @Value("${app.domain}")
    private String domain;

    public void sendResetMail(String toEmail, String token) {

        String resetLink = domain + "/reset-password?token=" + token;

        String subject = "[Synapse] 비밀번호 재설정 안내";

        String htmlContent = """
                <div style="text-align:center"><div style="font-family: Arial, sans-serif; line-height: 1.6;">
                                    <h2>🔐 비밀번호 재설정</h2>
                
                                    <p>안녕하세요, Synapse입니다.</p>
                
                                    <p>아래 버튼을 클릭하여 비밀번호를 재설정해주세요.</p>
                
                                    <a href="%s"\s
                                       style="
                                           display:inline-block;
                                           padding:12px 20px;
                                           margin-top:10px;
                                           font-size:16px;
                                           color:white;
                                           background-color:#4CAF50;
                                           text-decoration:none;
                                           border-radius:5px;">
                                        비밀번호 재설정
                                    </a>
                
                                    <p style="margin-top:20px;">
                                        이 링크는 <b>10분 동안</b>만 유효합니다.
                                    </p>
                
                                    <p>감사합니다.</p>
                                </div></div>
                """.formatted(resetLink);

        try {
            MimeMessage message = mailSender.createMimeMessage();

            MimeMessageHelper helper =
                    new MimeMessageHelper(message, "UTF-8");

            helper.setTo(toEmail);
            helper.setSubject(subject);
            helper.setText(htmlContent, true); // true = HTML

            mailSender.send(message);

        } catch (Exception e) {
            throw new BusinessException(ErrorCode.INTERNAL_SERVER_ERROR);
        }
    }
}