package com.ssafy.synapse.kafka.repository;

import com.ssafy.synapse.kafka.event.EventLog;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

@Repository
public interface EventLogRepository extends JpaRepository<EventLog, Long> {
}