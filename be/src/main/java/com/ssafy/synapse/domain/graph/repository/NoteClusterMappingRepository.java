package com.ssafy.synapse.domain.graph.repository;

import com.ssafy.synapse.domain.graph.entity.NoteClusterMapping;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

/**
 * 노트 - 클러스터 매핑 Repository
 */
public interface NoteClusterMappingRepository extends JpaRepository<NoteClusterMapping, Long> {

    /**
     * 특정 클러스터에 속한 노트 조회
     */
    List<NoteClusterMapping> findByClusterClusterId(Long clusterId);

    /**
     * 여러 클러스터에 속한 노트 조회 (N+1 방지)
     */
    List<NoteClusterMapping> findByClusterClusterIdIn(List<Long> clusterIds);

}
