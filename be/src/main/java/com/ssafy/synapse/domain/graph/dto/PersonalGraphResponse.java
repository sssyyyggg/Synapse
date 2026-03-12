package com.ssafy.synapse.domain.graph.dto;

import java.util.List;

public record PersonalGraphResponse(
        List<GraphNodeDto> nodes,
        List<GraphEdgeDto> edges,
        List<GraphManualEdgeDto> manualEdges,
        List<GraphClusterDto> clusters

) {
}
