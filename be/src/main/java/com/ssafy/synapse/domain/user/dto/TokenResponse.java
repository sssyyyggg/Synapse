package com.ssafy.synapse.domain.user.dto;

import lombok.Builder;

@Builder
public record TokenResponse(
        String accessToken
) {
}
