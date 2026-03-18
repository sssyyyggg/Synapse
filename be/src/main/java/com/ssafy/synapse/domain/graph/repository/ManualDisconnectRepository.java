package com.ssafy.synapse.domain.graph.repository;

import com.ssafy.synapse.domain.graph.entity.ManualDisconnect;
import org.springframework.data.jpa.repository.JpaRepository;

public interface ManualDisconnectRepository extends JpaRepository<ManualDisconnect, Long> {
}
