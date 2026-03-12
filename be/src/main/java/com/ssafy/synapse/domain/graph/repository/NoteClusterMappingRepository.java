package com.ssafy.synapse.domain.graph.repository;

import com.ssafy.synapse.domain.graph.entity.NoteClusterMapping;
import org.springframework.data.jpa.repository.JpaRepository;

public interface NoteClusterMappingRepository extends JpaRepository<NoteClusterMapping, Long> {
}
