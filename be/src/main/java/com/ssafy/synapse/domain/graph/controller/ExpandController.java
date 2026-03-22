package com.ssafy.synapse.domain.graph.controller;

import com.ssafy.synapse.domain.graph.dto.request.ExpandRequest;
import com.ssafy.synapse.domain.graph.dto.request.ExpandAppendRequest;
import com.ssafy.synapse.domain.graph.dto.response.ExpandResponse;
import com.ssafy.synapse.domain.graph.service.ExpandService;
import com.ssafy.synapse.global.util.ApiResponse;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import io.swagger.v3.oas.annotations.Parameter;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@Tag(name = "Expand ", description = "그래프 확장 및 편입 API (a.k.a BBANG)")
@RestController
@RequiredArgsConstructor
@RequestMapping("/api")
public class ExpandController {

    private final ExpandService expandService;

    /**
     * 그래프 확장 기능 (MVP 2)
     */
    @Operation(
            summary = "그래프 확장",
            description = """
                    특정 노트를 기준으로 유사한 public 노트들을 탐색하여
                    임시 확장 그래프를 생성합니다.
                    """
    )
    @PostMapping("/expand")
    public ResponseEntity<ApiResponse<ExpandResponse>> expand(
            @Parameter(description = "그래프 확장 요청 DTO", required = true)
            @RequestBody @Valid ExpandRequest request
    ) {
        ExpandResponse response = expandService.expand(request);
        return ResponseEntity.ok(ApiResponse.success(response));
    }


    /**
     * 확장 노트 내 워크스페이스로 편입
     */
    @Operation(
            summary = "확장 노트 워크스페이스 추가",
            description = """
                    확장 그래프에서 선택한 노트를
                    내 워크스페이스로 가져오고,
                    수동 연결을 생성합니다.
                    """
    )
    @PostMapping("/expand/append")
    public ResponseEntity<ApiResponse<Void>> append(
            @Parameter(description = "확장 노트 편입 요청 DTO", required = true)
            @RequestBody @Valid ExpandAppendRequest request
    ) {
        expandService.append(request);
        return ResponseEntity.ok(ApiResponse.success("Append completed"));
    }
}