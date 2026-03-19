package com.ssafy.synapse.domain.cluster.repository;

import com.ssafy.synapse.domain.cluster.entity.ClusteringSession;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;

/**
 * ClusteringSession Repository
 */
public interface ClusteringSessionRepository extends JpaRepository<ClusteringSession, Long> {

    /**
     * 현재 활성 ClusteringSession 조회
     */
    Optional<ClusteringSession> findByUserUserIdAndIsActiveTrue(Long userId);
}