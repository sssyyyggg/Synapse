package com.ssafy.synapse.domain.graph.repository;

import com.ssafy.synapse.domain.graph.entity.Edge;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

/**
 * 자동 간선 조회 Repository
 */
public interface EdgeRepository extends JpaRepository<Edge, Long> {

    /**
     * 특정 EdgeSession에 속한 자동 간선 조회
     */
    List<Edge> findByEdgeSessionEdgeSessionId(Long edgeSessionId);

}