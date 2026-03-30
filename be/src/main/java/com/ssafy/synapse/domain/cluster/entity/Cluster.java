package com.ssafy.synapse.domain.cluster.entity;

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
@Table(name = "Cluster")
public class Cluster {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long clusterId;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "session_id", nullable = false)
    private ClusteringSession session;

    private Integer clusterIdx; // 군집 번호

    @Column(columnDefinition = "json")
    private String centroidVector; // 군집의 중심점 벡터 데이터
}