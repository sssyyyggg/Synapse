package com.ssafy.synapse.kafka.producer;

import com.ssafy.synapse.global.enums.EntityType;
import com.ssafy.synapse.global.enums.EventType;
import com.ssafy.synapse.kafka.event.DeadLetterEvent;
import com.ssafy.synapse.kafka.event.EventLog;
import com.ssafy.synapse.kafka.repository.DeadLetterEventRepository;
import com.ssafy.synapse.kafka.repository.EventLogRepository;
import lombok.Builder;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.kafka.core.KafkaTemplate;
import org.springframework.kafka.support.SendResult;
import org.springframework.stereotype.Service;

import java.time.LocalDateTime;
import java.util.concurrent.CompletableFuture;

@Slf4j
@Service
@RequiredArgsConstructor
public class KafkaProducerService {

    private final KafkaTemplate<String, String> kafkaTemplate;

    // 영수증을 DB에 저장할 Repository 주입
    private final EventLogRepository eventLogRepository;
    private final DeadLetterEventRepository deadLetterEventRepository;

    /**
     * @param topic 카프카 토픽 이름
     * @param eventKey 이벤트 고유 키 (예: note-created:120)
     * @param eventType 이벤트 타입 (CREATE, UPDATE 등)
     * @param entityType 엔티티 타입 (NOTE, USER 등)
     * @param entityId 엔티티 PK 번호
     * @param payload 실제 보낼 JSON 데이터
     */
    public void sendMessage(String topic, String eventKey, EventType eventType,
                            EntityType entityType, Long entityId, String payload) {

        log.info("🚀 Kafka 메시지 발송 준비 - Topic: {}, Key: {}", topic, eventKey);

        // 1. 카프카로 발송!
        CompletableFuture<SendResult<String, String>> future = kafkaTemplate.send(topic, eventKey, payload);

        // 2. 콜백(수령 확인증) 처리
        future.whenComplete((result, ex) -> {
            if (ex == null) {
                log.info("✅ 카프카 발송 성공! [Offset: {}]", result.getRecordMetadata().offset());

                // 🟢 성공 로그 저장 (Event_log 테이블)
                EventLog eventLog = EventLog.builder()
                        .eventKey(eventKey)
                        .eventType(eventType)
                        .entityType(entityType)
                        .entityId(entityId)
                        .payload(payload)
                        .build();
                eventLogRepository.save(eventLog);

            } else {
                log.error("❌ 카프카 발송 실패! [Key: {}] 이유: {}", eventKey, ex.getMessage());

                // 실패 로그 저장 (Dead_letter_event 테이블)
                DeadLetterEvent deadLetter = DeadLetterEvent.builder()
                        .eventKey(eventKey)
                        .eventType(eventType)
                        .entityType(entityType)
                        .entityId(entityId)
                        .payload(payload)
                        .errorMessage(ex.getMessage())
                        .failedAt(LocalDateTime.now())
                        .build();
                deadLetterEventRepository.save(deadLetter);
            }
        });
    }
}