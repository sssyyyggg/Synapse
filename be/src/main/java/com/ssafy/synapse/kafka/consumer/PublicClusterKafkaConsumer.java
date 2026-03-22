package com.ssafy.synapse.kafka.consumer;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.ssafy.synapse.kafka.dto.ClusteringEventDto;
import com.ssafy.synapse.kafka.dto.GraphEventDto;
import lombok.RequiredArgsConstructor;
import org.springframework.data.redis.core.RedisTemplate;
import org.springframework.kafka.annotation.KafkaListener;
import org.springframework.stereotype.Component;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

@Component
@RequiredArgsConstructor
public class PublicClusterKafkaConsumer {

    private final RedisTemplate<String, Object> redisTemplate;
    private final ObjectMapper objectMapper;

    private static final Logger log =
            LoggerFactory.getLogger(PublicClusterKafkaConsumer.class);

    @KafkaListener(
            topics = "synapse-public-clustering-topic",
            groupId = "public-clustering-consumer-group"
    )
    public void consume(String message) {

        try {
            ClusteringEventDto event =
                    objectMapper.readValue(message, ClusteringEventDto.class);

            log.info("Public clustering event received: {}", event);

        } catch (Exception e) {
            log.error("Public clustering event processing failed. message={}", message, e);
        }
    }
}