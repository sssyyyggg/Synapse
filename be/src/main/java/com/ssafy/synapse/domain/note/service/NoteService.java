package com.ssafy.synapse.domain.note.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.ssafy.synapse.domain.graph.repository.ManualConnectRepository;
import com.ssafy.synapse.domain.graph.repository.ManualDisconnectRepository;
import com.ssafy.synapse.domain.note.dto.request.NoteCreateRequest;
import com.ssafy.synapse.domain.note.dto.request.NoteSearchCondition;
import com.ssafy.synapse.domain.note.dto.request.NoteUpdateRequest;
import com.ssafy.synapse.domain.note.dto.request.NoteVisibilityRequest;
import com.ssafy.synapse.domain.note.dto.response.CategoryNoteGroupResponse;
import com.ssafy.synapse.domain.note.dto.response.NoteResponse;
import com.ssafy.synapse.domain.note.entity.Category;
import com.ssafy.synapse.domain.note.entity.Note;
import com.ssafy.synapse.domain.note.repository.CategoryRepository;
import com.ssafy.synapse.domain.note.repository.NoteRepository;
import com.ssafy.synapse.domain.user.entity.User;
import com.ssafy.synapse.domain.user.repository.UserRepository;
import com.ssafy.synapse.global.enums.EntityType;
import com.ssafy.synapse.global.enums.EventType;
import com.ssafy.synapse.global.enums.NoteSearchType;
import com.ssafy.synapse.global.enums.Visibility;
import com.ssafy.synapse.global.exception.BusinessException;
import com.ssafy.synapse.global.exception.ErrorCode;
import com.ssafy.synapse.kafka.dto.NoteEventDto;
import com.ssafy.synapse.kafka.producer.KafkaProducerService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

@Slf4j
@Service
@RequiredArgsConstructor
@Transactional
public class NoteService {

    private final NoteRepository noteRepository;
    private final UserRepository userRepository;
    private final CategoryRepository categoryRepository;

    private final ManualConnectRepository manualConnectRepository;
    private final ManualDisconnectRepository manualDisconnectRepository;

    private final KafkaProducerService kafkaProducerService;
    private final ObjectMapper objectMapper;

    public NoteResponse createNote(Long userId, NoteCreateRequest request) {

        User user = userRepository.findById(userId)
                .orElseThrow(() -> new BusinessException(ErrorCode.USER_NOT_FOUND));

        Category category = null;

        if (request.getCategoryId() != null) {
            category = categoryRepository.findByCategoryIdAndUser_UserId(request.getCategoryId(), userId)
                    .orElseThrow(() -> new BusinessException(ErrorCode.CATEGORY_NOT_FOUND));
        }

        Visibility visibility = request.getVisibility() != null
                ? request.getVisibility()
                : Visibility.PRIVATE;

        Note note = noteRepository.save(new Note(
                user,
                category,
                request.getTitle(),
                request.getContent(),
                visibility
        ));

        // 이벤트 발행
        sendNoteCreatedEvent(note);

        return NoteResponse.from(note);
    }

    public NoteResponse getNote(Long noteId, Long userId) {
        Note note = getNoteOrThrow(noteId);
        validateReadable(note, userId);
        return NoteResponse.from(note);
    }

    public NoteResponse updateNote(Long noteId, Long userId, NoteUpdateRequest request) {
        Note note = getNoteOrThrow(noteId);
        validateOwner(note, userId);

        note.update(
                request.getTitle(),
                request.getContent()
        );

        // 이벤트 발행
        sendNoteCreatedEvent(note);

        return NoteResponse.from(note);
    }

    public void deleteNote(Long noteId, Long userId) {
        Note note = getNoteOrThrow(noteId);
        validateOwner(note, userId);

        // 해당 노트가 포함된 수동 연결/끊김 관계 삭제
        manualConnectRepository.deleteAllByNote1IdOrNote2Id(noteId, noteId);
        manualDisconnectRepository.deleteAllByNote1IdOrNote2Id(noteId, noteId);

        note.softDelete();
    }

    public NoteResponse updateVisibility(Long noteId, Long userId, NoteVisibilityRequest request) {
        Note note = getNoteOrThrow(noteId);
        validateOwner(note, userId);

        note.updateVisibility(request.getVisibility());

        return NoteResponse.from(note);
    }

    public List<CategoryNoteGroupResponse> getPersonalNotes(
            Long userId,
            String keyword,
            NoteSearchType type
    ) {

        NoteSearchCondition condition = NoteSearchCondition.builder()
                .userId(userId)
                .keyword(keyword)
                .type(type)
                .build();

        List<Note> notes = noteRepository.searchNotes(condition);

        Map<Category, List<Note>> grouped = notes.stream()
                .collect(Collectors.groupingBy(Note::getCategory));

        return grouped.entrySet().stream()
                // Uncategorized를 항상 마지막에 보내기
                .sorted((e1, e2) -> {
                    if (e1.getKey() == null) return 1;
                    if (e2.getKey() == null) return -1;
                    return 0;
                })
                .map(entry -> CategoryNoteGroupResponse.from(entry.getKey(), entry.getValue()))
                .toList();
    }

    public Page<NoteResponse> getPublicNotes(
            String keyword,
            NoteSearchType type,
            int page,
            int size
    ) {

        Pageable pageable = PageRequest.of(page, size);

        NoteSearchCondition condition = NoteSearchCondition.builder()
                .visibility(Visibility.PUBLIC)
                .keyword(keyword)
                .type(type)
                .build();

        return noteRepository
                .searchNotesPage(condition, pageable)
                .map(NoteResponse::from);
    }

    public NoteResponse appendNote(Long noteId, Long userId, Boolean fromExpand) {

        // 1. 원본 노트 조회
        Note source = getNoteOrThrow(noteId);

        // 2. PUBLIC 검증
        if (source.getVisibility() != Visibility.PUBLIC) {
            throw new BusinessException(ErrorCode.NOTE_FORBIDDEN);
        }

        // 3. 사용자 조회
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new BusinessException(ErrorCode.USER_NOT_FOUND));

        // 4. 복제 생성
        Note copied = Note.copyOf(user, source);
        copied.updateFromExpand(fromExpand);

        // 5. 저장
        noteRepository.save(copied);

        // 이벤트 발행
        sendNoteCreatedEvent(copied);

        return NoteResponse.from(copied);
    }

    // =========================
    // 공통 로직
    // =========================

    private Note getNoteOrThrow(Long noteId) {
        return noteRepository.findByNoteIdAndDeletedAtIsNull(noteId)
                .orElseThrow(() -> new BusinessException(ErrorCode.NOTE_NOT_FOUND));
    }

    private void validateOwner(Note note, Long userId) {
        if (!note.getUser().getUserId().equals(userId)) {
            throw new BusinessException(ErrorCode.NOTE_FORBIDDEN);
        }
    }

    private void validateReadable(Note note, Long userId) {
        boolean isOwner = note.getUser().getUserId().equals(userId);

        if (isOwner) return;

        if (note.getVisibility() == Visibility.PUBLIC) return;

        throw new BusinessException(ErrorCode.NOTE_FORBIDDEN);
    }

    private void sendNoteCreatedEvent(Note note) {
        try {
            String eventKey = "note-created:" + note.getNoteId();

            NoteEventDto dto = new NoteEventDto(
                    note.getNoteId(),
                    String.valueOf(note.getUser().getUserId()),
                    note.getTitle(),
                    note.getFromExpand()
            );

            String payload = objectMapper.writeValueAsString(dto);

            kafkaProducerService.sendMessage(
                    "synapse-note-topic",
                    eventKey,
                    EventType.NOTE_CREATED,
                    EntityType.NOTE,
                    note.getNoteId(),
                    payload
            );

        } catch (Exception e) {
            log.error("Kafka 이벤트 생성 실패", e);
        }
    }
}