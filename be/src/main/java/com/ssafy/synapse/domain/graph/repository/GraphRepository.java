package com.ssafy.synapse.domain.graph.repository;

import com.ssafy.synapse.domain.graph.entity.Graph;
import org.springframework.data.jpa.repository.JpaRepository;

public interface GraphRepository extends JpaRepository<Graph, Long> {
}
