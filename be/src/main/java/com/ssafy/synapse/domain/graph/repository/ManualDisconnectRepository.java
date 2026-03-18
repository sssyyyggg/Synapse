package com.ssafy.synapse.domain.graph.repository;

import com.ssafy.synapse.domain.graph.entity.ManualConnect;
import com.ssafy.synapse.domain.graph.entity.ManualDisconnect;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface ManualDisconnectRepository extends JpaRepository<ManualDisconnect, Long> {

    // 특정 유저의 수동 끊김 조회
    List<ManualDisconnect> findByUserId(Long userId);

    // 유저ID와 두 노트로 수동 끊김 정보 찾기
    Optional<ManualDisconnect> findByUserIdAndNote1IdAndNote2Id(Long userId, Long note1Id, Long note2Id);

    // 유저ID와 두 노트로 수동 끊김 삭제하기
    void deleteByUserIdAndNote1IdAndNote2Id(Long userId, Long note1Id, Long note2Id);
}
