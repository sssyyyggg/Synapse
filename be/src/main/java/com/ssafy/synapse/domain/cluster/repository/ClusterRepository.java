package com.ssafy.synapse.domain.cluster.repository;

import com.ssafy.synapse.domain.cluster.entity.Cluster;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

/**
 * Cluster Repository
 */
public interface ClusterRepository extends JpaRepository<Cluster, Long> {

    /**
     * 특정 클러스터 세션의 군집 조회
     */
    List<Cluster> findBySessionSessionId(Long clusterSessionId);

    /**
     * 현재 활성 세션 기준 cluster이면서 clusterId와 일치하는 매핑 정보 조회
     */

    Optional<Cluster> findByClusterIdAndSession_IsActiveTrue(Long clusterId);
}