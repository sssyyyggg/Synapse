package com.ssafy.synapse.ai.client;

import com.ssafy.synapse.ai.dto.ExpandAiRequest;
import com.ssafy.synapse.ai.dto.ExpandAiResponse;
import com.ssafy.synapse.domain.graph.dto.response.ExpandResponse;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;
import org.springframework.web.reactive.function.client.WebClient;

@Component
@RequiredArgsConstructor
public class CalcClient {

    private final WebClient webClient;

    @Value("${ai.server.url}")
    private String aiServerUrl;

    public ExpandAiResponse expand(ExpandAiRequest request) {

        return webClient.post()
                .uri(aiServerUrl + "/expand")
                .bodyValue(request)
                .retrieve()
                .bodyToMono(ExpandAiResponse.class)
                .block(); // MVP 단계에서는 block 허용
    }
}