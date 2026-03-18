package com.ssafy.synapse.kafka.repository;

import com.ssafy.synapse.kafka.event.DeadLetterEvent;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

@Repository
public interface DeadLetterEventRepository extends JpaRepository<DeadLetterEvent, Long> {
    // 나중에 스케줄러가 "실패한 것만 다시 줘!" 할 때 쓸 메서드를 미리 적어둡니다.
    // List<DeadLetterEvent> findByEventType(EventType eventType);
}