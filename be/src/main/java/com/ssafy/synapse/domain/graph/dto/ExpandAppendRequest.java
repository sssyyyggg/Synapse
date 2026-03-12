package com.ssafy.synapse.domain.graph.dto;

import jakarta.validation.constraints.NotNull;

public record ExpandAppendRequest(
        @NotNull
        Long sourceNoteId,

        @NotNull
        Long targetNoteId
) {
}
