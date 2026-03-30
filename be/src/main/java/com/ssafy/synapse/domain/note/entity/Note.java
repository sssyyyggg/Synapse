package com.ssafy.synapse.domain.note.entity;

import com.ssafy.synapse.domain.user.entity.User;
import com.ssafy.synapse.global.enums.Visibility;
import jakarta.persistence.*;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;
import org.hibernate.annotations.CreationTimestamp;
import org.hibernate.annotations.UpdateTimestamp;

import java.time.LocalDateTime;

@Entity
@Table(name = "Note")
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class Note {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long noteId;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "user_id", nullable = false)
    private User user;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "category_id")
    private Category category;

    private String title;

    @Column(columnDefinition = "TEXT")
    private String content; // 마크다운 본문 저장

    @Enumerated(EnumType.STRING)
    private Visibility visibility; // PRIVATE, PUBLIC, FRIEND

    private Long createdBy; // 작성자 ID

    @CreationTimestamp
    private LocalDateTime createdAt;

    @UpdateTimestamp
    private LocalDateTime updatedAt;

    private LocalDateTime deletedAt; // Soft Delete용

    private Boolean isCore; // PageRank 알고리즘 결과 핵심 노트 여부

    private Boolean fromExpand; // 시스템 추천(회색선)을 통해 생성되었는지 여부

    public Note(User user, Category category, String title, String content, Visibility visibility) {
        this.user = user;
        this.category = category;
        this.title = title;
        this.content = content;
        this.visibility = visibility;
        this.createdBy = user.getUserId();
        this.fromExpand = false; // 기본값: false
    }

    public void update(String title, String content) {
        this.title = title;
        this.content = content;
    }

    public void softDelete() {
        this.deletedAt = LocalDateTime.now();
    }

    public void updateVisibility(Visibility visibility) {
        this.visibility = visibility;
    }

    public void updateFromExpand(Boolean fromExpand) {
        this.fromExpand = fromExpand;
    }

    public void updateCategory(Category category) {
        this.category = category;
    }
    public static Note copyOf(User user, Note source) {
        Note note = new Note(
                user,
                null, // category 복제 X (정책)
                source.getTitle(),
                source.getContent(),
                Visibility.PRIVATE // 기본 PRIVATE
        );

        // 원본 작성자 유지
        note.createdBy = source.getCreatedBy();

        return note;
    }
}
