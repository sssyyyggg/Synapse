package com.ssafy.synapse.domain.note.listener;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.ssafy.synapse.domain.note.entity.Note;
import com.ssafy.synapse.domain.note.event.NoteCreatedEvent;
import com.ssafy.synapse.global.enums.EntityType;
import com.ssafy.synapse.global.enums.EventType;
import com.ssafy.synapse.kafka.dto.NoteEventDto;
import com.ssafy.synapse.kafka.producer.KafkaProducerService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Component;
import org.springframework.transaction.event.TransactionPhase;
import org.springframework.transaction.event.TransactionalEventListener;

@Component
@RequiredArgsConstructor
@Slf4j
public class NoteEventListener {

    private final KafkaProducerService kafkaProducerService;
    private final ObjectMapper objectMapper;

    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)
    public void handle(NoteCreatedEvent event) {
        try {
            String eventKey = "note-created:" + event.noteId();

            NoteEventDto dto = new NoteEventDto(
                    event.noteId(),
                    event.userId(),
                    event.title(),
                    event.content()
            );

            String payload = objectMapper.writeValueAsString(dto);

            kafkaProducerService.sendMessage(
                    "synapse-note-topic",
                    eventKey,
                    EventType.NOTE_CREATED,
                    EntityType.NOTE,
                    event.noteId(),
                    payload
            );

        } catch (Exception e) {
            log.error("Kafka 이벤트 생성 실패", e);
        }
    }
}