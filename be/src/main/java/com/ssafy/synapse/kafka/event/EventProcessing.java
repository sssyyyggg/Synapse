package com.ssafy.synapse.kafka.event;

import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import lombok.AccessLevel;
import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.NoArgsConstructor;

import java.time.LocalDateTime;

@Entity
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
@Table(name = "Event_processing")
@AllArgsConstructor
public class EventProcessing {
    @Id
    private String eventKey;

    private LocalDateTime processedAt;
}