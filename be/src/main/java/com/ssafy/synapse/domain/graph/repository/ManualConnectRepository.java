package com.ssafy.synapse.domain.graph.repository;

import com.ssafy.synapse.domain.graph.entity.ManualConnect;
import org.springframework.data.jpa.repository.JpaRepository;

public interface ManualConnectRepository extends JpaRepository<ManualConnect, Long> {
}
