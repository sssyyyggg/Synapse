package com.ssafy.synapse.domain.graph.repository;

import com.ssafy.synapse.domain.graph.entity.EdgeSession;
import org.springframework.data.jpa.repository.JpaRepository;

public interface EdgeSessionRepository extends JpaRepository<EdgeSession, Long> {
}
