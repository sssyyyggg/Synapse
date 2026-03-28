package com.ssafy.synapse.domain.note.service;

import com.ssafy.synapse.domain.note.dto.request.CategoryRequest;
import com.ssafy.synapse.domain.note.dto.response.CategoryNoteResponse;
import com.ssafy.synapse.domain.note.dto.response.CategoryResponse;
import com.ssafy.synapse.domain.note.dto.response.NoteResponse;
import com.ssafy.synapse.domain.note.entity.Category;
import com.ssafy.synapse.domain.note.entity.Note;
import com.ssafy.synapse.domain.note.repository.CategoryRepository;
import com.ssafy.synapse.domain.note.repository.NoteRepository;
import com.ssafy.synapse.domain.user.entity.User;
import com.ssafy.synapse.domain.user.repository.UserRepository;
import com.ssafy.synapse.global.exception.BusinessException;
import com.ssafy.synapse.global.exception.ErrorCode;
import lombok.RequiredArgsConstructor;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class CategoryService {

    private final CategoryRepository categoryRepository;
    private final NoteRepository noteRepository;
    private final UserRepository userRepository;
    private final StringRedisTemplate stringRedisTemplate;

    public List<CategoryResponse> getCategories(Long userId) {
        return categoryRepository.findAllByUser_UserId(userId).stream()
                .map(CategoryResponse::from)
                .collect(Collectors.toList());
    }

    public List<CategoryNoteResponse> getCategoryNotes(Long userId) {
        // 1. 카테고리 목록 조회
        List<Category> categories = categoryRepository.findAllByUser_UserId(userId);
        
        // 2. 전체 노트 조회 (성능을 위해 한 번에 조회 후 메모리에서 그룹핑)
        List<Note> allNotes = noteRepository.findAllByUser_UserIdAndDeletedAtIsNull(userId);
        
        // 3. 카테고리 ID별로 노트 그룹핑
        Map<Long, List<NoteResponse>> notesByCategory = allNotes.stream()
                .map(NoteResponse::from)
                .collect(Collectors.groupingBy(
                        note -> {
                            // NoteResponse에는 categoryId가 없으므로 카테고리 이름을 기준으로 하거나 
                            // 별도의 그룹핑 로직이 필요함. 
                            // 여기서는 엔티티 allNotes를 기준으로 그룹핑하는 것이 더 정확함.
                            return 0L; // 임시값
                        }
                ));
        
        // 위 로직 수정: 엔티티 기반 그룹핑
        Map<Long, List<Note>> groupingByEntity = allNotes.stream()
                .collect(Collectors.groupingBy(
                        note -> note.getCategory() != null ? note.getCategory().getCategoryId() : -1L
                ));

        List<CategoryNoteResponse> responses = new ArrayList<>();

        // 4. 카테고리별 응답 생성
        for (Category category : categories) {
            List<Note> notes = groupingByEntity.getOrDefault(category.getCategoryId(), new ArrayList<>());
            responses.add(CategoryNoteResponse.of(
                    category.getCategoryId(),
                    category.getCategoryName(),
                    notes.stream().map(NoteResponse::from).collect(Collectors.toList())
            ));
        }

        // 5. 미분류(null) 카테고리 추가
        List<Note> unclassifiedNotes = groupingByEntity.getOrDefault(-1L, new ArrayList<>());
        if (!unclassifiedNotes.isEmpty()) {
            responses.add(CategoryNoteResponse.of(
                    null,
                    "미분류",
                    unclassifiedNotes.stream().map(NoteResponse::from).collect(Collectors.toList())
            ));
        }

        return responses;
    }

    @Transactional
    public CategoryResponse createCategory(Long userId, CategoryRequest request) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new BusinessException(ErrorCode.USER_NOT_FOUND));

        if (categoryRepository.existsByUser_UserIdAndCategoryName(userId, request.getCategoryName())) {
            throw new BusinessException(ErrorCode.DUPLICATE_CATEGORY_NAME);
        }

        Category category = Category.builder()
                .user(user)
                .categoryName(request.getCategoryName())
                .build();

        Category savedCategory = categoryRepository.save(category);
        invalidatePersonalGraphCache(userId);
        return CategoryResponse.from(savedCategory);
    }

    @Transactional
    public CategoryResponse updateCategory(Long categoryId, Long userId, CategoryRequest request) {
        Category category = categoryRepository.findByCategoryIdAndUser_UserId(categoryId, userId)
                .orElseThrow(() -> new BusinessException(ErrorCode.CATEGORY_NOT_FOUND));

        if (categoryRepository.existsByUser_UserIdAndCategoryName(userId, request.getCategoryName())) {
            throw new BusinessException(ErrorCode.DUPLICATE_CATEGORY_NAME);
        }

        category.updateCategoryName(request.getCategoryName());
        invalidatePersonalGraphCache(userId);
        return CategoryResponse.from(category);
    }

    @Transactional
    public void deleteCategory(Long categoryId, Long userId) {
        Category category = categoryRepository.findByCategoryIdAndUser_UserId(categoryId, userId)
                .orElseThrow(() -> new BusinessException(ErrorCode.CATEGORY_NOT_FOUND));

        // 해당 카테고리에 속한 노트를 미분류(null)로 전환
        noteRepository.setCategoryToNullByCategoryId(categoryId, userId);

        categoryRepository.delete(category);
        invalidatePersonalGraphCache(userId);
    }

    private void invalidatePersonalGraphCache(Long userId) {
        stringRedisTemplate.delete("personal-graph:user:" + userId);
    }
}
