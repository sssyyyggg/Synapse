package com.ssafy.synapse.domain.note.repository;

import com.ssafy.synapse.domain.note.entity.Note;
import com.ssafy.synapse.global.enums.NoteSearchType;

import java.util.List;

public interface NoteRepositoryCustom {
    List<Note> searchNotes(Long userId, String keyword, NoteSearchType type);
}
