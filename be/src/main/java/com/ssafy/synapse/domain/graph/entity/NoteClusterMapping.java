package com.ssafy.synapse.domain.graph.entity;

import com.ssafy.synapse.domain.cluster.entity.Cluster;
import com.ssafy.synapse.domain.note.entity.Note;
import jakarta.persistence.*;
import lombok.AccessLevel;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;

@Entity
@Getter
@Builder // 추가
@AllArgsConstructor(access = AccessLevel.PRIVATE) // 추가
@NoArgsConstructor(access = AccessLevel.PROTECTED)
@Table(name = "Note_Cluster_Mapping")
public class NoteClusterMapping {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long mapId;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "cluster_id", nullable = false)
    private Cluster cluster;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "note_id", nullable = false)
    private Note note;
}