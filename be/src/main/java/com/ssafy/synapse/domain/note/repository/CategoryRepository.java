package com.ssafy.synapse.domain.note.repository;

import com.ssafy.synapse.domain.note.entity.Category;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface CategoryRepository extends JpaRepository<Category, Long> {
    List<Category> findAllByUser_UserId(Long userId);
    Optional<Category> findByCategoryIdAndUser_UserId(Long categoryId, Long userId);
    boolean existsByUser_UserIdAndCategoryName(Long userId, String categoryName);
}
