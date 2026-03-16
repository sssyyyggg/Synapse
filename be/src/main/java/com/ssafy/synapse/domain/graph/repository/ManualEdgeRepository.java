package com.ssafy.synapse.domain.graph.repository;

import com.ssafy.synapse.domain.graph.entity.ManualEdge;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

/**
 * 수동 간선 Repository
 */
public interface ManualEdgeRepository extends JpaRepository<ManualEdge, Long> {

    /**
     * 특정 유저의 수동 연결 조회
     */
    List<ManualEdge> findByUserId(Long userId);

}