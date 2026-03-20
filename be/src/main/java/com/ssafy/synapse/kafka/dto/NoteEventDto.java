package com.ssafy.synapse.kafka.dto;

// 💡 발송자(Producer)와 수신자(Consumer)가 서로 약속한 편지 양식입니다.
public record NoteEventDto(
        Long noteId,
        String authorId,
        String title,
        Boolean fromExpand
) {
}