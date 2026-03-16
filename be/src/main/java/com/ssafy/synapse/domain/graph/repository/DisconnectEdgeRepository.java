package com.ssafy.synapse.domain.graph.repository;

import com.ssafy.synapse.domain.graph.entity.ManualEdge;
import org.springframework.data.jpa.repository.JpaRepository;

public interface DisconnectEdgeRepository extends JpaRepository<ManualEdge, Long> {
}
