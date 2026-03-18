package com.ssafy.synapse.domain.graph.repository;

import com.ssafy.synapse.domain.graph.entity.ManualConnect;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface ManualConnectRepository extends JpaRepository<ManualConnect, Long> {

    // 특정 유저의 수동 연결 조회
    List<ManualConnect> findByUserId(Long userId);
}
