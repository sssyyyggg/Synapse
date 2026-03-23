package com.ssafy.synapse.domain.cluster.service;

import com.ssafy.synapse.domain.cluster.entity.Cluster;
import com.ssafy.synapse.domain.cluster.entity.ClusterResultStaging;
import com.ssafy.synapse.domain.cluster.entity.ClusteringSession;
import com.ssafy.synapse.domain.cluster.repository.ClusterRepository;
import com.ssafy.synapse.domain.cluster.repository.ClusterResultStagingRepository;
import com.ssafy.synapse.domain.cluster.repository.ClusteringSessionRepository;
import com.ssafy.synapse.domain.graph.entity.NoteClusterMapping;
import com.ssafy.synapse.domain.graph.repository.NoteClusterMappingRepository;
import com.ssafy.synapse.domain.note.entity.Note;
import com.ssafy.synapse.domain.note.repository.NoteRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

@Slf4j
@Service
@RequiredArgsConstructor
public class PublicClusteringService {

    private final ClusteringSessionRepository clusteringSessionRepository;
    private final ClusterResultStagingRepository stagingRepository;
    private final ClusterRepository clusterRepository;
    private final NoteClusterMappingRepository mappingRepository;
    private final NoteRepository noteRepository;

    @Transactional
    public void processStagingData() {
        log.info("🚀 퍼블릭 클러스터링 결과 이관 작업 시작");

        // 1. 임시 테이블 데이터 읽기
        List<ClusterResultStaging> stagings = stagingRepository.findAll();
        if (stagings.isEmpty()) {
            log.warn("⚠️ Staging 테이블에 처리할 데이터가 없습니다.");
            return;
        }

        // 2. 기존 퍼블릭 세션 비활성화
        clusteringSessionRepository.deactivateAllPublicSessions();

        // 3. 새로운 퍼블릭 세션 생성
        ClusteringSession newSession = ClusteringSession.builder()
                .user(null) // 퍼블릭을 의미
                .isActive(true)
                .build();
        clusteringSessionRepository.save(newSession);

        // 4. 고유한 Cluster 생성 및 캐싱 (Map 사용으로 중복 생성 방지)
        Map<Integer, Cluster> clusterCache = new HashMap<>();
        for (ClusterResultStaging staging : stagings) {
            clusterCache.computeIfAbsent(staging.getClusterIdx(), idx -> {
                Cluster cluster = Cluster.builder()
                        .session(newSession)
                        .clusterIdx(idx)
                        .centroidVector(staging.getCentroidVector())
                        .build();
                return clusterRepository.save(cluster);
            });
        }

        // 5. Note - Cluster 매핑 엔티티 대량 생성
        List<NoteClusterMapping> mappings = new ArrayList<>();
        for (ClusterResultStaging staging : stagings) {
            Cluster cluster = clusterCache.get(staging.getClusterIdx());
            
            // getReferenceById를 사용하여 불필요한 DB Select 쿼리 방지 (프록시 객체 할당)
            Note noteProxy = noteRepository.getReferenceById(staging.getNoteId());

            NoteClusterMapping mapping = NoteClusterMapping.builder()
                    .cluster(cluster)
                    .note(noteProxy)
                    .build();
            mappings.add(mapping);
        }
        
        // 6. 매핑 테이블에 일괄 저장
        mappingRepository.saveAll(mappings);

        // 7. 작업이 끝난 임시 테이블 데이터 초기화
        stagingRepository.deleteAllInBatch();

        log.info("✅ 퍼블릭 클러스터링 이관 완료! (생성된 군집 수: {}, 매핑된 노트 수: {})", 
                 clusterCache.size(), mappings.size());
    }
}