package com.ssafy.synapse.kafka.consumer;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.ssafy.synapse.kafka.dto.GraphEventDto;
import lombok.RequiredArgsConstructor;
import org.springframework.data.redis.core.RedisTemplate;
import org.springframework.kafka.annotation.KafkaListener;
import org.springframework.stereotype.Component;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;


@Component
@RequiredArgsConstructor
public class GraphKafkaConsumer {

    private final RedisTemplate<String, Object> redisTemplate;
    private final ObjectMapper objectMapper;

    private static final Logger log = LoggerFactory.getLogger(GraphKafkaConsumer.class);

    @KafkaListener(topics = {
                "cluster-similarity-generated",
                "personal-graph-generated"
            },
            groupId = "graph-consumer-group")
    public void consume(String message) {

        try {
            GraphEventDto event =
                    objectMapper.readValue(message, GraphEventDto.class);

            Long userId = event.userId();

            // 캐시 삭제
            String key = "personal-graph:user:" + userId;
            redisTemplate.delete(key);

        } catch (Exception e) {
            log.error("Kafka message processing failed. message={}", message, e);
        }
    }
}
