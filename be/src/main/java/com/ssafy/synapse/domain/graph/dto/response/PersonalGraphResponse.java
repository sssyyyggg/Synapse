package com.ssafy.synapse.domain.graph.dto.response;

import com.ssafy.synapse.domain.graph.dto.GraphClusterDto;
import com.ssafy.synapse.domain.graph.dto.GraphEdgeDto;
import com.ssafy.synapse.domain.graph.dto.GraphNodeDto;
import io.swagger.v3.oas.annotations.media.Schema;

import java.util.List;

@Schema(description = "사용자의 퍼스널 그래프 정보 응답 DTO")
public record PersonalGraphResponse(

        @Schema(
                description = "그래프에 포함된 노드 목록 (사용자의 노트)",
                requiredMode = Schema.RequiredMode.REQUIRED
        )
        List<GraphNodeDto> nodes,

        @Schema(
                description = "노드 간 연결된 간선 정보",
                requiredMode = Schema.RequiredMode.REQUIRED
        )
        List<GraphEdgeDto> edges,

        @Schema(
                description = "그래프 클러스터 정보",
                requiredMode = Schema.RequiredMode.REQUIRED
        )
        List<GraphClusterDto> clusters

) {
}