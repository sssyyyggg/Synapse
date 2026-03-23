package com.ssafy.synapse.domain.cluster.repository;

import com.ssafy.synapse.domain.cluster.entity.ClusterResultStaging;
import org.springframework.data.jpa.repository.JpaRepository;

public interface ClusterResultStagingRepository extends JpaRepository<ClusterResultStaging, Long> {
    // 스프링이 임시 테이블 데이터를 싹 읽어가고 나면 비워줘야 하므로 전체 삭제 기능이 유용합니다.
}