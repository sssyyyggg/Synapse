package com.ssafy.synapse.domain.note.dto.request;

import com.ssafy.synapse.global.enums.NoteSearchType;
import com.ssafy.synapse.global.enums.Visibility;
import lombok.Builder;
import lombok.Getter;

@Getter
@Builder
public class NoteSearchCondition {

    private Long userId;          // personal용
    private String keyword;
    private NoteSearchType type;
    private Visibility visibility; // public용
}
