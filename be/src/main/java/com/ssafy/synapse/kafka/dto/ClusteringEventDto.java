package com.ssafy.synapse.kafka.dto;

import com.ssafy.synapse.global.enums.EntityType;
import com.ssafy.synapse.global.enums.EventType;
import lombok.Data;

@Data
public class ClusteringEventDto {
    private String eventKey;
    private EventType eventType;
    private EntityType entityType;
    private Long entityId;
    private String payload;
}