package com.ssafy.synapse.kafka.dto;

import com.fasterxml.jackson.annotation.JsonProperty;

public record GraphEventDto(
        @JsonProperty("user_id") Long userId
) { }
