package com.ssafy.synapse.domain.graph.repository;

import com.ssafy.synapse.domain.graph.entity.ManualConnect;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface ManualConnectRepository extends JpaRepository<ManualConnect, Long> {

    // 특정 유저의 수동 연결 조회
    List<ManualConnect> findByUserUserId(Long userId);

    // 유저ID와 두 노트로 수동 간선 정보 찾기
    Optional<ManualConnect> findByUserUserIdAndNote1IdAndNote2Id(Long userId, Long note1Id, Long note2Id);

    // 유저ID와 두 노트로 수동 간선 삭제하기
    void deleteByUserUserIdAndNote1IdAndNote2Id(Long userId, Long note1Id, Long note2Id);
}
