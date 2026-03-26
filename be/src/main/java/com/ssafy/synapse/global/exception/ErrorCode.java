package com.ssafy.synapse.global.exception;

import lombok.Getter;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;

@Getter
@RequiredArgsConstructor
public enum ErrorCode {
    // Global (C)
    INVALID_INPUT_VALUE(HttpStatus.BAD_REQUEST, "C001", "올바르지 않은 입력값입니다."),
    INTERNAL_SERVER_ERROR(HttpStatus.INTERNAL_SERVER_ERROR, "C002", "서버 에러가 발생했습니다."),
    FORBIDDEN(HttpStatus.FORBIDDEN, "C003", "접근 권한이 없습니다."),
    AI_SERVER_ERROR(HttpStatus.INTERNAL_SERVER_ERROR, "C004", "AI 서버 통신 중 오류가 발생했습니다."),
    AI_INVALID_RESPONSE(HttpStatus.INTERNAL_SERVER_ERROR, "C005", "AI 서버 응답이 올바르지 않습니다."),
    AI_SERVER_TIMEOUT(HttpStatus.GATEWAY_TIMEOUT, "C006", "AI 서버 응답 시간이 초과되었습니다."),

    // Auth (A)
    UNAUTHORIZED(HttpStatus.UNAUTHORIZED, "A001", "인증에 실패했습니다. 유효한 토큰이 필요합니다."),
    LOGIN_FAILED(HttpStatus.UNAUTHORIZED, "A002", "이메일 또는 비밀번호가 일치하지 않습니다."),
    INVALID_RESET_TOKEN(HttpStatus.BAD_REQUEST, "A003", "유효하지 않거나 만료된 토큰입니다."),

    // User/Auth (U)
    USER_NOT_FOUND(HttpStatus.NOT_FOUND, "U001", "사용자를 찾을 수 없습니다."),
    USER_ERROR(HttpStatus.BAD_REQUEST, "U002", "유저 서비스 에러"),
    WRONG_PASSWORD(HttpStatus.BAD_REQUEST, "U003", "비밀번호가 일치하지 않습니다."),
    SAME_AS_OLD_PASSWORD(HttpStatus.BAD_REQUEST, "U004", "기존 비밀번호와 동일하게 변경할 수 없습니다."),


    // Note (N)
    NOTE_NOT_FOUND(HttpStatus.NOT_FOUND, "N001", "노트를 찾을 수 없습니다."),
    NOTE_FORBIDDEN(HttpStatus.FORBIDDEN, "N002", "해당 노트에 접근할 수 없습니다."),

    // Category (CT)
    CATEGORY_NOT_FOUND(HttpStatus.NOT_FOUND, "CT01", "카테고리를 찾을 수 없습니다."),
    DUPLICATE_CATEGORY_NAME(HttpStatus.BAD_REQUEST, "CT02", "이미 존재하는 카테고리 이름입니다."),

    // Graph (G)
    GRAPH_SESSION_NOT_FOUND(HttpStatus.NOT_FOUND, "G001", "그래프 세션을 찾을 수 없습니다."),
    INVALID_EDGE_REQUEST(HttpStatus.BAD_REQUEST, "G002", "잘못된 노트 연결 요청입니다."),
    DUPLICATE_EDGE_REQUEST(HttpStatus.BAD_REQUEST, "G003", "이미 존재하는 연결입니다."),
    SELF_CONNECTION_NOT_ALLOWED(HttpStatus.BAD_REQUEST, "G004", "자기 자신과 연결할 수 없습니다."),
    EXPAND_NO_CANDIDATE_NOTES(HttpStatus.NOT_FOUND, "G005", "확장할 후보 노트가 존재하지 않습니다."),

    // Cluster (CL)
    CLUSTER_SESSION_NOT_FOUND(HttpStatus.NOT_FOUND, "CL001", "클러스터 세션을 찾을 수 없습니다."),
    CLUSTER_NOT_FOUND(HttpStatus.NOT_FOUND, "CL002", "클러스터를 찾을 수 없습니다.");

    private final HttpStatus status;
    private final String code;
    private final String message;
}
