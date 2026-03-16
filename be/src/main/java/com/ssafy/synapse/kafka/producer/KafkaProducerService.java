package com.ssafy.synapse.kafka.producer;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.kafka.core.KafkaTemplate;
import org.springframework.stereotype.Service;

@Slf4j
@Service
@RequiredArgsConstructor
public class KafkaProducerService {

    // Spring Boot가 제공하는 카프카 발송 핵심 템플릿
    private final KafkaTemplate<String, String> kafkaTemplate;

    /**
     * 아무 팀원이나 이 메서드를 호출하면 카프카로 메시지가 날아갑니다!
     * @param topic 카프카 토픽 이름 (예: note-created)
     * @param message 보낼 데이터 (보통 JSON 형태의 문자열)
     */
    public void sendMessage(String topic, String message) {
        log.info("🚀 Kafka 메시지 발송 준비 - Topic: {}, Message: {}", topic, message);
        kafkaTemplate.send(topic, message);
    }
}