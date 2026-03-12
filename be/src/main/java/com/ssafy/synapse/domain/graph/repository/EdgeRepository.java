package com.ssafy.synapse.domain.graph.repository;

import com.ssafy.synapse.domain.graph.entity.Edge;
import org.springframework.data.jpa.repository.JpaRepository;

public interface EdgeRepository extends JpaRepository<Edge, Long> {
}
