package com.ssafy.synapse.domain.note.repository;

import com.ssafy.synapse.domain.note.entity.Category;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;

public interface CategoryRepository extends JpaRepository<Category, Long> {
    Optional<Category> findByCategoryIdAndUser_UserId(Long categoryId, Long userId);
}
