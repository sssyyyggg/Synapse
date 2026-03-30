package com.ssafy.synapse.kafka.consumer;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.ssafy.synapse.domain.cluster.repository.ClusterResultStagingRepository; // 💡 추가된 import 문
import com.ssafy.synapse.domain.cluster.service.PublicClusteringService;
import com.ssafy.synapse.kafka.dto.ClusteringEventDto;
import com.ssafy.synapse.kafka.event.DeadLetterEvent;
import com.ssafy.synapse.kafka.event.EventLog;
import com.ssafy.synapse.kafka.event.EventProcessing;
import com.ssafy.synapse.kafka.repository.DeadLetterEventRepository;
import com.ssafy.synapse.kafka.repository.EventLogRepository;
import com.ssafy.synapse.kafka.repository.EventProcessingRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.kafka.annotation.KafkaListener;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;

@Slf4j
@Component
@RequiredArgsConstructor
public class PublicClusteringConsumer {

    private final ObjectMapper objectMapper;
    private final EventProcessingRepository eventProcessingRepository;
    private final EventLogRepository eventLogRepository;
    private final DeadLetterEventRepository deadLetterEventRepository;
    private final PublicClusteringService publicClusteringService;
    private final ClusterResultStagingRepository stagingRepository;

    @KafkaListener(topics = "synapse-public-clustering-topic", groupId = "clustering-consumer-group")
    @Transactional // DB 작업이 많으므로 트랜잭션 걸어줍니다.
    public void consume(String message) {
        log.info("📥 스파크로부터 클러스터링 이벤트 수신: {}", message);

        ClusteringEventDto dto = null;
        try {
            // 1. JSON 파싱
            dto = objectMapper.readValue(message, ClusteringEventDto.class);

            // 2. 중복 확인 (EventProcessing 테이블 조회)
            if (eventProcessingRepository.existsById(dto.getEventKey())) {
                log.warn("🚨 이미 처리된 이벤트입니다. 무시합니다. Key: {}", dto.getEventKey());
                return;
            }

            // 3. 비즈니스 로직 처리
            if (dto.getEventType() == com.ssafy.synapse.global.enums.EventType.PUBLIC_CLUSTERING_START) {
                log.info("▶️ 비즈니스 로직: 클러스터링 시작 처리...");

                // 💡 핵심 추가 로직: 새로운 배치가 시작되었으므로, 기존의 더미 데이터 싹 밀기!
                stagingRepository.deleteAllInBatch();

            } else if (dto.getEventType() == com.ssafy.synapse.global.enums.EventType.PUBLIC_CLUSTERING_DONE) {
                log.info("⏹️ 비즈니스 로직: 클러스터링 완료 처리. 임시 데이터 이관 시작...");
                
                // 💡 핵심 추가 로직: 스파크가 임시 테이블에 넣어둔 데이터를 정규 테이블로 이관!
                publicClusteringService.processStagingData();
            }

            // 4. 성공 처리: EventProcessing(중복방지용) 및 EventLog 저장
            eventProcessingRepository.save(new EventProcessing(dto.getEventKey(), LocalDateTime.now()));
            
            eventLogRepository.save(EventLog.builder()
                    .eventKey(dto.getEventKey())
                    .eventType(dto.getEventType())
                    .entityType(dto.getEntityType())
                    .entityId(dto.getEntityId())
                    .payload(dto.getPayload())
                    .build());
            
            log.info("✅ 클러스터링 이벤트 처리 및 EventLog 저장 완료");

        } catch (Exception e) {
            log.error("❌ 클러스터링 이벤트 처리 중 에러 발생: {}", e.getMessage());

            // 5. 실패 처리: DeadLetterEvent 저장 (파싱 성공한 DTO가 있을 때만)
            if (dto != null && dto.getEventKey() != null) {
                deadLetterEventRepository.save(DeadLetterEvent.builder()
                        .eventKey(dto.getEventKey())
                        .eventType(dto.getEventType())
                        .entityType(dto.getEntityType())
                        .entityId(dto.getEntityId())
                        .payload(message) // 받은 원본 메시지 통째로 저장
                        .errorMessage(e.getMessage())
                        .failedAt(LocalDateTime.now())
                        .build());
            }
        }
    }
}