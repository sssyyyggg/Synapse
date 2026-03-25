package com.ssafy.synapse.domain.note.repository;

import com.ssafy.synapse.domain.note.entity.Note;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;

public interface NoteRepository extends JpaRepository<Note, Long>, NoteRepositoryCustom {
    Optional<Note> findByNoteIdAndDeletedAtIsNull(Long noteId); // soft delete

    List<Note> findAllByUser_UserIdAndDeletedAtIsNull(Long userId);

    @Modifying(clearAutomatically = true)
    @Query("update Note n set n.category = null where n.category.categoryId = :categoryId and n.user.userId = :userId")
    void setCategoryToNullByCategoryId(@Param("categoryId") Long categoryId, @Param("userId") Long userId);

    // ID 목록에 포함된 노트들 찾기
    List<Note> findByNoteIdIn(List<Long> noteIds);

    // ID 목록에 포함된 삭제되지 않은 노드들 찾기
    List<Note> findByNoteIdInAndDeletedAtIsNull(List<Long> ids);

    // 유저 ID와 노트 ID로 노트 조회
    List<Note> findByNoteIdInAndUserUserId(List<Long> ids, Long userId);
}
