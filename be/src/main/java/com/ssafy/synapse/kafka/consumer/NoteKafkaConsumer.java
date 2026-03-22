package com.ssafy.synapse.kafka.consumer;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.ssafy.synapse.kafka.dto.NoteEventDto;
import lombok.RequiredArgsConstructor;
import org.springframework.kafka.annotation.KafkaListener;
import org.springframework.stereotype.Component;

@Component
@RequiredArgsConstructor
public class NoteKafkaConsumer {

    private final ObjectMapper objectMapper;

    @KafkaListener(
            topics = "synapse-note-topic",
            groupId = "note-consumer-group"
    )
    public void consume(String message) {

        try {
            NoteEventDto event =
                    objectMapper.readValue(message, NoteEventDto.class);

            Long noteId = event.noteId();

            // TODO: 1. 중복 처리 체크 (EventProcessing)
            // TODO: 2. AI 서버 호출
            // TODO: 3. 임베딩 저장

        } catch (Exception e) {
            // ❗ 반드시 로그 남겨야 함
        }
    }
}
