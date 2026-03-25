package com.ssafy.synapse.domain.graph.repository;

import com.ssafy.synapse.domain.graph.entity.UserPrivateThreshold;
import com.ssafy.synapse.domain.user.entity.User;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;

public interface UserPrivateThresholdRepository extends JpaRepository<UserPrivateThreshold, Long> {

    // user로 조회
    Optional<UserPrivateThreshold> findByUser(User user);

    // userId로 조회 (실무에서 더 많이 씀)
    Optional<UserPrivateThreshold> findByUser_UserId(Long userId);

    // 존재 여부 체크 (초기 생성 시 유용)
    boolean existsByUser(User user);

    boolean existsByUser_UserId(Long userId);
}