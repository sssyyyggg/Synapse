package com.ssafy.synapse.domain.note.event;

import com.ssafy.synapse.domain.note.entity.Note;
import lombok.Getter;

@Getter
public record NoteCreatedEvent(
        Long noteId,
        Long userId,
        String title,
        String content
) {}
