package com.ssafy.synapse.domain.cluster.repository;

import com.ssafy.synapse.domain.cluster.entity.ClusteringSession;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;

import java.util.Optional;

public interface ClusteringSessionRepository extends JpaRepository<ClusteringSession, Long> {

    Optional<ClusteringSession> findByUserUserIdAndIsActiveTrue(Long userId);

    // 추가된 코드: 퍼블릭 세션 일괄 비활성화 (반환 타입 void 적용)
    @Modifying(clearAutomatically = true)
    @Query("UPDATE ClusteringSession c SET c.isActive = false WHERE c.user IS NULL AND c.isActive = true")
    void deactivateAllPublicSessions();

    // 유저ID가 null인 활성 세션 중 가장 최근 세션 정보 조회
    Optional<ClusteringSession> findTopByUserUserIdIsNullAndIsActiveTrueOrderByCreatedAtDesc();
}