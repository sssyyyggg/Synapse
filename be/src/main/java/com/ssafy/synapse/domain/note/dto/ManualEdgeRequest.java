package com.ssafy.synapse.domain.note.dto;

import jakarta.validation.constraints.NotNull;

public record ManualEdgeRequest(

        @NotNull
        Long noteId1,

        @NotNull
        Long noteId2
) {
}
