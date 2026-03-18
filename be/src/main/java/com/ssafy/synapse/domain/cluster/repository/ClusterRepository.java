package com.ssafy.synapse.domain.cluster.repository;

import com.ssafy.synapse.domain.cluster.entity.Cluster;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

/**
 * Cluster Repository
 */
public interface ClusterRepository extends JpaRepository<Cluster, Long> {

    /**
     * 특정 클러스터 세션의 군집 조회
     */
    List<Cluster> findByClusterSessionId(Long clusterSessionId);
}