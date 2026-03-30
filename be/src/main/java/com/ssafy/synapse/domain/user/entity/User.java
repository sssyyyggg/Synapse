package com.ssafy.synapse.domain.user.entity;

import com.ssafy.synapse.global.enums.SocialType;
import jakarta.persistence.*;
import lombok.AccessLevel;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import org.hibernate.annotations.CreationTimestamp;
import org.hibernate.annotations.UpdateTimestamp;

import java.time.LocalDateTime;

@Entity
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
@Table(name = "User")
public class User {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long userId; // PK

    private String email; // 사용자 이메일
    private String nickname; // 닉네임
    private String password; // 비밀번호
    private String profileImage; // 프로필 이미지 URL

    @Enumerated(EnumType.STRING)
    private SocialType socialType; // 소셜 로그인 타입

    private String socialUserId; // 소셜 로그인 시 해당 유저의 고유 ID

    @CreationTimestamp
    private LocalDateTime createdAt; // 생성일

    @UpdateTimestamp
    private LocalDateTime updatedAt; // 수정일

    private LocalDateTime deletedAt; // 탈퇴일 (Soft Delete용)

    @Builder
    public User(String email, String nickname, String password, String profileImage, SocialType socialType, String socialUserId) {
        this.email = email;
        this.nickname = nickname;
        this.password = password;
        this.profileImage = profileImage;
        this.socialType = socialType;
        this.socialUserId = socialUserId;
    }

    public void updateNickname(String nickname) {
        this.nickname = nickname;
    }

    public void updateProfileImage(String profileImage) {
        this.profileImage = profileImage;
    }

    public void updatePassword(String password) {
        this.password = password;
    }

    public void withdraw() {
        this.deletedAt = LocalDateTime.now();
        this.email = this.email + "_DELETED_" + System.currentTimeMillis();
        this.nickname = "탈퇴한 사용자";
        this.password = null;
        this.profileImage = null;
        this.socialUserId = null;
    }
}