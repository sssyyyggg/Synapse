package com.ssafy.synapse.domain.note.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.ssafy.synapse.ai.client.ClusterClient;
import com.ssafy.synapse.domain.cluster.entity.Cluster;
import com.ssafy.synapse.domain.cluster.repository.ClusterRepository;
import com.ssafy.synapse.domain.graph.entity.NoteClusterMapping;
import com.ssafy.synapse.domain.graph.repository.ManualConnectRepository;
import com.ssafy.synapse.domain.graph.repository.ManualDisconnectRepository;
import com.ssafy.synapse.domain.graph.repository.NoteClusterMappingRepository;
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

    private final ClusterClient clusterClient;
    private final ClusterRepository clusterRepository;
    private final NoteClusterMappingRepository mappingRepository;

    private final org.springframework.data.redis.core.RedisTemplate<String, Object> redisTemplate;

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

        redisTemplate.delete("personal-graph:user:" + userId);

        return NoteResponse.from(note);
    }

    public void deleteNote(Long noteId, Long userId) {
        Note note = getNoteOrThrow(noteId);
        validateOwner(note, userId);

        // 해당 노트가 포함된 수동 연결/끊김 관계 삭제
        manualConnectRepository.deleteAllByNote1IdOrNote2Id(noteId, noteId);
        manualDisconnectRepository.deleteAllByNote1IdOrNote2Id(noteId, noteId);

        note.softDelete();

        redisTemplate.delete("personal-graph:user:" + userId);
    }

    public NoteResponse updateVisibility(Long noteId, Long userId, NoteVisibilityRequest request) {
        Note note = getNoteOrThrow(noteId);
        validateOwner(note, userId);

        Visibility before = note.getVisibility();
        Visibility after = request.getVisibility();

        note.updateVisibility(after);

        if (before != after) { // 변경이 있을 때만 처리

            if (after == Visibility.PUBLIC) {
                handlePrivateToPublic(note);
            } else {
                handlePublicToPrivate(note);
            }
        }

        redisTemplate.delete("personal-graph:user:" + userId);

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

        return NoteResponse.from(copied);
    }

    @Transactional
    public NoteResponse updateCategory(Long noteId, Long categoryId, Long userId) {
        Note note = getNoteOrThrow(noteId);
        validateOwner(note, userId);

        Category category = null;

        if (categoryId != null) {
            category = categoryRepository.findByCategoryIdAndUser_UserId(categoryId, userId)
                    .orElseThrow(() -> new BusinessException(ErrorCode.CATEGORY_NOT_FOUND));
        }

        note.updateCategory(category);

        redisTemplate.delete("personal-graph:user:" + userId);

        return NoteResponse.from(note);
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
                    note.getUser().getUserId(),
                    note.getTitle(),
                    note.getContent()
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

    private void handlePrivateToPublic(Note note) {

        try {
            // 1. 이미 active public cluster에 매핑되어 있는지 확인
            if (mappingRepository
                    .findActivePublicClusterMapping(note.getNoteId())
                    .isPresent()) {
                log.info("Already mapped to active public cluster. skip. noteId={}", note.getNoteId());
                return;
            }

            // 2. FastAPI 호출
            Long clusterId = clusterClient.inferPublicCluster(note.getNoteId()).getClusterId();

            // 3. 반드시 active session cluster만 조회
            Cluster cluster = clusterRepository
                    .findByClusterIdAndSession_IsActiveTrue(clusterId)
                    .orElse(null);

            if (cluster == null) {
                log.warn("Cluster not found or inactive. skip. clusterId={}", clusterId);
                return;
            }

            // 4. 매핑 저장
            mappingRepository.save(
                    NoteClusterMapping.builder()
                            .cluster(cluster)
                            .note(note)
                            .build()
            );

        } catch (Exception e) {
            log.error("Public cluster sync failed. noteId={}", note.getNoteId(), e);
        }
    }

    private void handlePublicToPrivate(Note note) {

        try {
            mappingRepository
                    .deleteActivePublicClusterMapping(
                            note.getNoteId()
                    );

        } catch (Exception e) {
            log.error("Public cluster removal failed. noteId={}", note.getNoteId(), e);
        }
    }

    /**
     * 노트 다중 삭제
     */
    public void deleteNotes(List<Long> noteIds, Long userId) {

        List<Note> notes = noteRepository.findByNoteIdInAndUserUserId(noteIds, userId);

        if (notes.size() != noteIds.size()) {
            throw new BusinessException(ErrorCode.NOTE_NOT_FOUND);
        }

        for (Note note : notes) {

            Long noteId = note.getNoteId();

            validateOwner(note, userId);

            manualConnectRepository.deleteAllByNote1IdOrNote2Id(noteId, noteId);
            manualDisconnectRepository.deleteAllByNote1IdOrNote2Id(noteId, noteId);

            note.softDelete(); // deleted_at = now
        }

        redisTemplate.delete("personal-graph:user:" + userId);
    }
}