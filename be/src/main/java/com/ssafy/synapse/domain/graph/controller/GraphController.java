package com.ssafy.synapse.domain.graph.controller;

import com.ssafy.synapse.domain.graph.dto.request.ManualEdgeRequest;
import com.ssafy.synapse.domain.graph.dto.response.PersonalGraphResponse;
import com.ssafy.synapse.domain.graph.service.GraphService;
import com.ssafy.synapse.global.security.userdetails.CustomUserDetails;
import com.ssafy.synapse.global.util.ApiResponse;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@Tag(name = "Graph", description = "개인 그래프 API")
@RestController
@RequiredArgsConstructor
@RequestMapping("/api/graph")
public class GraphController {

    private final GraphService graphService;

    @Operation(summary = "개인 그래프 조회", description = "인증된 사용자의 personal 그래프를 조회합니다.")
    @GetMapping("/personal/{userId}")
    public ResponseEntity<ApiResponse<PersonalGraphResponse>> getPersonalGraph(
            @AuthenticationPrincipal CustomUserDetails userDetails,
            @PathVariable Long userId
    ) {
        Long authenticatedUserId = userDetails.getUser().getUserId();
        PersonalGraphResponse response = graphService.getPersonalGraph(authenticatedUserId);
        return ResponseEntity.ok(ApiResponse.success(response));
    }

    @Operation(summary = "노트 수동 연결", description = "인증된 사용자의 노트 간 수동 연결을 생성합니다.")
    @PostMapping("/link")
    public ResponseEntity<ApiResponse<Void>> connect(
            @AuthenticationPrincipal CustomUserDetails userDetails,
            @RequestParam Long userId,
            @Valid @RequestBody ManualEdgeRequest request
    ) {
        Long authenticatedUserId = userDetails.getUser().getUserId();
        graphService.connect(authenticatedUserId, request);
        return ResponseEntity.ok(ApiResponse.success(null));
    }

    @Operation(summary = "노트 연결 해제", description = "인증된 사용자의 노트 간 수동 연결을 해제합니다.")
    @PostMapping("/unlink")
    public ResponseEntity<ApiResponse<Void>> disconnect(
            @AuthenticationPrincipal CustomUserDetails userDetails,
            @RequestParam Long userId,
            @Valid @RequestBody ManualEdgeRequest request
    ) {
        Long authenticatedUserId = userDetails.getUser().getUserId();
        graphService.disconnect(authenticatedUserId, request);
        return ResponseEntity.ok(ApiResponse.success(null));
    }
}
