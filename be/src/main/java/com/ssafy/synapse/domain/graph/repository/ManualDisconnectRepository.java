package com.ssafy.synapse.domain.graph.repository;

import com.ssafy.synapse.domain.graph.entity.ManualDisconnect;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface ManualDisconnectRepository extends JpaRepository<ManualDisconnect, Long> {

    // 특정 유저의 수동 연결 조회
    List<ManualDisconnect> findByUserId(Long userId);
}
