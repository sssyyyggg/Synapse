package com.ssafy.synapse.ai.client;

import com.ssafy.synapse.domain.graph.dto.request.ExpandRequest;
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

    public ExpandResponse expand(ExpandRequest request) {

        return webClient.post()
                .uri(aiServerUrl + "/expand")
                .bodyValue(request)
                .retrieve()
                .bodyToMono(ExpandResponse.class)
                .block(); // MVP 단계에서는 block 허용
    }
}