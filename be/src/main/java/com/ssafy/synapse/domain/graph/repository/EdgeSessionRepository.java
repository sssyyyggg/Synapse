package com.ssafy.synapse.domain.graph.repository;

import com.ssafy.synapse.domain.graph.entity.EdgeSession;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

import java.util.Optional;

/**
 * EdgeSession Repository
 */
public interface EdgeSessionRepository extends JpaRepository<EdgeSession, Long> {

    /**
     * 현재 활성 EdgeSession 조회
     */
    @Query("""
        select e
        from EdgeSession e
        where e.user.userId = :userId
        and e.isActive = true
    """)
    Optional<EdgeSession> findActiveSession(Long userId);

}