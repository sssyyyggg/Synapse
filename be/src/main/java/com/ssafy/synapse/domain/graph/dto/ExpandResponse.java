package com.ssafy.synapse.domain.graph.dto;

import java.util.List;

public record ExpandResponse(
        Long baseNoteId,
        List<ExpandNodeDto> nodes,
        List<ExpandEdgeDto> edges
) {
}
