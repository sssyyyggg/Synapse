package com.ssafy.synapse.global.config;

import org.apache.kafka.clients.admin.NewTopic;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.kafka.config.TopicBuilder;

@Configuration
public class KafkaTopicConfig {

    // 💡 서버가 켜질 때 스프링이 카프카에 "파티션 3개짜리 우체통 만들어줘!" 라고 명령합니다.
    @Bean
    public NewTopic synapseNoteTopic() {
        return TopicBuilder.name("synapse-note-topic")
                .partitions(3) // 우리가 결정한 비율
                .replicas(1) // 카프카 서버가 1대뿐이므로 복제본은 1개로 설정
                .build();
    }

    // 새 노트의 임시 군집 추론 및 유사도 계산 완료
    @Bean
    public NewTopic clusterSimilarityTopic() {
        return TopicBuilder.name("cluster-similarity-generated")
                .partitions(3)
                .replicas(1)
                .build();
    }

    // 개인의 모든 노트를 이용한 재군집화
    @Bean
    public NewTopic personalGraphTopic() {
        return TopicBuilder.name("personal-graph-generated")
                .partitions(3)
                .replicas(1)
                .build();
    }


    // public clustering 시작/끝
    @Bean
    public NewTopic publicClusteringTopic() {
        return TopicBuilder.name("synapse-public-clustering-topic")
                .partitions(3)
                .replicas(1)
                .build();
    }

    @Bean
    public NewTopic clusterSimilarityGeneratedTopic() {
        return TopicBuilder.name("cluster-similarity-generated")
                .partitions(3)
                .replicas(1)
                .build();
    }

    @Bean
    public NewTopic personalGraphGeneratedTopic() {
        return TopicBuilder.name("personal-graph-generated")
                .partitions(3)
                .replicas(1)
                .build();
    }

    @Bean
    public NewTopic embeddingGeneratedTopic() {
        return TopicBuilder.name("embedding-generated")
                .partitions(3)
                .replicas(1)
                .build();
    }
}