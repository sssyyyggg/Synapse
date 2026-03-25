package com.ssafy.synapse.ai.client;

import com.ssafy.synapse.ai.dto.ExpandAiRequest;
import com.ssafy.synapse.ai.dto.ExpandAiResponse;
import com.ssafy.synapse.global.exception.BusinessException;
import com.ssafy.synapse.global.exception.ErrorCode;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatusCode;
import org.springframework.stereotype.Component;
import org.springframework.web.reactive.function.client.WebClient;
import java.time.Duration;

@Component
@RequiredArgsConstructor
public class CalcClient {

    private final WebClient webClient;

    @Value("${ai.server.url}")
    private String aiServerUrl;

    @Value("${ai.server.api-key}")
    private String apiKey;

    public ExpandAiResponse expand(ExpandAiRequest request) {

        ExpandAiResponse response = webClient.post()
                .uri(aiServerUrl + "/expand")
                .header("X-API-KEY", apiKey)
                .bodyValue(request)
                .retrieve()
                .onStatus(HttpStatusCode::isError, res ->
                        res.bodyToMono(String.class)
                                .map(body -> new BusinessException(ErrorCode.AI_SERVER_ERROR, body))
                )
                .bodyToMono(ExpandAiResponse.class)
                .timeout(Duration.ofSeconds(30))
                .onErrorMap(
                        java.util.concurrent.TimeoutException.class,
                        ex -> new BusinessException(ErrorCode.AI_SERVER_TIMEOUT)
                )
                .block();

        if (response == null || response.nodes() == null) {
            throw new BusinessException(ErrorCode.AI_INVALID_RESPONSE);
        }

        return response;
    }
}