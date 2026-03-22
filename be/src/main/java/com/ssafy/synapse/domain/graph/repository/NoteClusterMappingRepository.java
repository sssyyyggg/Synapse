package com.ssafy.synapse.domain.graph.repository;

import com.ssafy.synapse.domain.graph.entity.NoteClusterMapping;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

/**
 * 노트 - 클러스터 매핑 Repository
 */
public interface NoteClusterMappingRepository extends JpaRepository<NoteClusterMapping, Long> {

    // 특정 클러스터에 속한 노트 조회
    List<NoteClusterMapping> findByClusterClusterId(Long clusterId);

    // 여러 클러스터에 속한 노트 조회 (N+1 방지)
    List<NoteClusterMapping> findByClusterClusterIdIn(List<Long> clusterIds);

    // 노트 아이디로 매핑 정보 조회
    Optional<NoteClusterMapping> findByNote_NoteId(Long noteId);

}
