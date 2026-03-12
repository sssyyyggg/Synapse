package com.ssafy.synapse.domain.cluster.repository;

import com.ssafy.synapse.domain.cluster.entity.ClusteringSession;
import org.springframework.data.jpa.repository.JpaRepository;

public interface ClusteringSessionRepository extends JpaRepository<ClusteringSession, Long> {
}
