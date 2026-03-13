package com.ssafy.synapse.domain.graph.dto;

/**
 * 확장 기능으로 추천된 타 유저의 노트. 임시 그래프를 구성함.
 * @param noteId 노트 고유ID
 * @param title 노트 제목
 * @param similarity 베이스 노트와의 유사도
 * @param authorId 노트 원본 작성자 ID
 * @param alreadyOwned 이미 내 워크스페이스에 존재하는지 여부
 */
public record ExpandNodeDto(
        Long noteId,
        String title,
        Double similarity,
        Long authorId, // 원본 작성자ID
        Boolean alreadyOwned // 이미 내 그래프에 확장된 노트인지 여부
        ) {
}
