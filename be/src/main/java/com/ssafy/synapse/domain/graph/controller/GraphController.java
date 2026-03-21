package com.ssafy.synapse.domain.graph.controller;

import com.ssafy.synapse.domain.graph.dto.request.ManualEdgeRequest;
import com.ssafy.synapse.domain.graph.dto.response.PersonalGraphResponse;
import com.ssafy.synapse.domain.graph.service.GraphService;
import com.ssafy.synapse.global.util.ApiResponse;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@Tag(name = "Graph", description = "그래프 관련 API")
@RestController
@RequiredArgsConstructor
@RequestMapping("/api/graph")
public class GraphController {

    private final GraphService graphService;

    /**
     * 개인 그래프 조회
     */
    @Operation(summary = "내 노트 그래프 조회", description = "사용자의 personal 그래프를 조회합니다.")
    @GetMapping("/personal/{userId}")
    public ResponseEntity<ApiResponse<PersonalGraphResponse>> getPersonalGraph(
            @PathVariable Long userId
    ) {

        PersonalGraphResponse response = graphService.getPersonalGraph(userId);

        return ResponseEntity.ok(ApiResponse.success(response));
    }


    /**
     * 수동 연결
     */
    @Operation(summary = "노트 수동 연결", description = "두 노트를 수동으로 연결합니다.")
    @PostMapping("/link")
    public ResponseEntity<ApiResponse<Void>> connect(
            @RequestParam Long userId,
            @Valid @RequestBody ManualEdgeRequest request
    ) {

        graphService.connect(userId, request);

        return ResponseEntity.ok(ApiResponse.success(null));
    }


    /**
     * 수동 연결 해제
     */
    @Operation(summary = "노트 연결 해제", description = "두 노트 간 연결을 해제합니다.")
    @PostMapping("/unlink")
    public ResponseEntity<ApiResponse<Void>> disconnect(
            @RequestParam Long userId,
            @Valid @RequestBody ManualEdgeRequest request
    ) {

        graphService.disconnect(userId, request);

        return ResponseEntity.ok(ApiResponse.success(null));
    }
}