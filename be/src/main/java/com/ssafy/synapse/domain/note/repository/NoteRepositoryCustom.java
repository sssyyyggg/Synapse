package com.ssafy.synapse.domain.note.repository;

import com.ssafy.synapse.domain.note.dto.request.NoteSearchCondition;
import com.ssafy.synapse.domain.note.entity.Note;
import com.ssafy.synapse.global.enums.NoteSearchType;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;

import java.util.List;

public interface NoteRepositoryCustom {
    List<Note> searchNotes(NoteSearchCondition condition);

    Page<Note> searchNotesPage(NoteSearchCondition condition, Pageable pageable);
}
