package com.ssafy.synapse.domain.graph.repository;

import com.ssafy.synapse.domain.graph.entity.NoteClusterMapping;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;

/**
 * 노트 - 클러스터 매핑 Repository
 */
public interface NoteClusterMappingRepository extends JpaRepository<NoteClusterMapping, Long> {

    // 특정 클러스터에 속한 노트 조회
    List<NoteClusterMapping> findByClusterClusterId(Long clusterId);

    // 여러 클러스터에 속한 노트 조회 (N+1 및 이너 조인 누락 방지)
    @Query("SELECT ncm FROM NoteClusterMapping ncm " +
           "JOIN FETCH ncm.note n " +
           "LEFT JOIN FETCH n.category " +
           "WHERE ncm.cluster.clusterId IN :clusterIds")
    List<NoteClusterMapping> findByClusterClusterIdIn(@Param("clusterIds") List<Long> clusterIds);

    // 노트 아이디로 매핑 정보 조회
    Optional<NoteClusterMapping> findByNote_NoteId(Long noteId);

    // 노트 아이디로 현재 active public cluster에 매핑되어 있는 정보 조회
    @Query("SELECT ncm FROM NoteClusterMapping ncm " +
            "WHERE ncm.note.noteId = :noteId " +
            "AND ncm.cluster.session.user IS NULL " +
            "AND ncm.cluster.session.isActive = true")
    Optional<NoteClusterMapping> findActivePublicClusterMapping(@Param("noteId") Long noteId);

    // 현재 활성 public 클러스터 매핑 정보 삭제
    @Modifying
    @Query("DELETE FROM NoteClusterMapping ncm " +
            "WHERE ncm.note.noteId = :noteId " +
            "AND ncm.cluster.session.user IS NULL " +
            "AND ncm.cluster.session.isActive = true")
    void deleteActivePublicClusterMapping(@Param("noteId") Long noteId);
}
