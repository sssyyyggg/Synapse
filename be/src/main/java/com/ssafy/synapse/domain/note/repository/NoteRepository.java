package com.ssafy.synapse.domain.note.repository;

import com.ssafy.synapse.domain.note.entity.Note;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;

public interface NoteRepository extends JpaRepository<Note, Long> {
    Optional<Note> findByNoteIdAndDeletedAtIsNull(Long noteId); // soft delete
}
