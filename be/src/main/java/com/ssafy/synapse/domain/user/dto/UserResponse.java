package com.ssafy.synapse.domain.user.dto;

import com.ssafy.synapse.domain.user.entity.User;
import com.ssafy.synapse.global.enums.SocialType;
import lombok.Builder;

@Builder
public record UserResponse(
        Long userId,
        String email,
        String nickname,
        String profileImage,
        SocialType socialType
) {
    public static UserResponse from(User user) {
        return UserResponse.builder()
                .userId(user.getUserId())
                .email(user.getEmail())
                .nickname(user.getNickname())
                .profileImage(user.getProfileImage())
                .socialType(user.getSocialType())
                .build();
    }
}
