package com.ssafy.synapse.domain.note.entity;

import jakarta.persistence.*;
import lombok.*;

@Entity
@Table(name = "Note_Embedding")
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class NoteEmbedding {
    @Id
    private Long noteId;

    @OneToOne(fetch = FetchType.LAZY)
    @MapsId // Note의 ID를 그대로 사용
    @JoinColumn(name = "note_id")
    private Note note;

    @Column(columnDefinition = "TEXT")
    private String summary; // LLM 요약문

    // JSON 타입의 벡터 데이터는 우선 String으로 매핑 (추후 Converter 적용 가능)
    @Column(columnDefinition = "json")
    private String embed1;

    @Column(columnDefinition = "json")
    private String embed2;

    @Column(columnDefinition = "json")
    private String embed3;
}