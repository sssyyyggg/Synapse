package com.ssafy.synapse.domain.cluster.entity;

import jakarta.persistence.*;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;

@Entity
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
@Table(name = "Cluster_Result_Staging")
public class ClusterResultStaging {
    
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id; // 임시 테이블의 자체 PK (스파크는 신경 안 써도 됨)

    private Long noteId;          // 군집에 포함된 노트 ID
    private Integer clusterIdx;   // 군집 번호 (0, 1, 2...)
    
    @Column(columnDefinition = "json")
    private String centroidVector; // 해당 군집의 중심점 벡터
}