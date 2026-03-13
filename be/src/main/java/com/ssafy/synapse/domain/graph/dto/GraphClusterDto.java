package com.ssafy.synapse.domain.graph.dto;

import java.util.List;

/**
 * 개인 그래프 군집 정보를 담아 반환하는 DTO.
 * @param clusterId 군집 ID
 * @param clusterIdx 군집 인덱스
 * @param noteIds 해당 군집에 속하는 노트 ID 리스트
 */
public record GraphClusterDto(
        Long clusterId,
        Integer clusterIdx,
        List<Long> noteIds
) {
}
