package com.ssafy.synapse.kafka.event;

import com.ssafy.synapse.global.enums.EntityType;
import com.ssafy.synapse.global.enums.EventType;
import jakarta.persistence.*;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;

import java.time.LocalDateTime;

@Entity
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
@Table(name = "Dead_letter_event")
public class DeadLetterEvent {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long deadLetterId;

    private String eventKey;

    @Enumerated(EnumType.STRING)
    private EventType eventType;

    @Enumerated(EnumType.STRING)
    private EntityType entityType;

    private Long entityId;

    @Column(columnDefinition = "json")
    private String payload;

    @Column(columnDefinition = "text")
    private String errorMessage;

    private LocalDateTime failedAt;
}