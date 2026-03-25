package com.ssafy.synapse.domain.graph.repository;

import com.ssafy.synapse.domain.graph.entity.EdgeSession;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Optional;

public interface EdgeSessionRepository extends JpaRepository<EdgeSession, Long> {

    /**
     * [방어 코드] 특정 유저의 모든 활성 세션을 비활성화 (0으로 변경)
     */
    @Modifying(clearAutomatically = true)
    @Query("update EdgeSession e set e.isActive = false where e.user.userId = :userId and e.isActive = true")
    void deactivateAllByUserId(@Param("userId") Long userId);

    /**
     * [방어 코드] 현재 활성 EdgeSession 조회 (혹시 데이터가 꼬여 여러 개일 경우 가장 최신 것 1개만 반환)
     */
    @Query("""
                select e
                from EdgeSession e
                where e.user.userId = :userId
                and e.isActive = true
                order by e.createdAt desc
                limit 1
            """)
    Optional<EdgeSession> findActiveSession(@Param("userId") Long userId);

}