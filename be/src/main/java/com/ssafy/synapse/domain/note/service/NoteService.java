package com.ssafy.synapse.domain.note.service;

import com.ssafy.synapse.domain.note.dto.request.NoteCreateRequest;
import com.ssafy.synapse.domain.note.dto.request.NoteUpdateRequest;
import com.ssafy.synapse.domain.note.dto.response.NoteResponse;
import com.ssafy.synapse.domain.note.entity.Category;
import com.ssafy.synapse.domain.note.entity.Note;
import com.ssafy.synapse.domain.note.repository.CategoryRepository;
import com.ssafy.synapse.domain.note.repository.NoteRepository;
import com.ssafy.synapse.domain.user.entity.User;
import com.ssafy.synapse.global.exception.BusinessException;
import com.ssafy.synapse.global.exception.ErrorCode;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
@Transactional
public class NoteService {

    private final NoteRepository noteRepository;
    private final CategoryRepository categoryRepository;

    public NoteResponse createNote(User user, NoteCreateRequest request) {

        Category category = null;

        if (request.getCategoryId() != null) {
            category = categoryRepository.findByCategoryIdAndUser_UserId(request.getCategoryId(), user.getUserId())
                    .orElseThrow(() -> new BusinessException(ErrorCode.CATEGORY_ERROR));
        }

        Note note = noteRepository.save(new Note(
                user,
                category,
                request.getTitle(),
                request.getContent(),
                request.getVisibility()
        ));

        return NoteResponse.from(note);
    }

    public NoteResponse getNote(Long noteId) {

        Note note = noteRepository.findByNoteIdAndDeletedAtIsNull(noteId)
                .orElseThrow(() -> new BusinessException(ErrorCode.NOTE_ERROR));

        return NoteResponse.from(note);
    }

    public NoteResponse updateNote(Long noteId, NoteUpdateRequest request) {

        Note note = noteRepository.findByNoteIdAndDeletedAtIsNull(noteId)
                .orElseThrow(() -> new BusinessException(ErrorCode.NOTE_ERROR));

        note.update(
                request.getTitle(),
                request.getContent(),
                request.getVisibility()
        );

        return NoteResponse.from(note);
    }

    public void deleteNote(Long noteId) {

        Note note = noteRepository.findByNoteIdAndDeletedAtIsNull(noteId)
                .orElseThrow(() -> new BusinessException(ErrorCode.NOTE_ERROR));

        note.softDelete();
    }

}