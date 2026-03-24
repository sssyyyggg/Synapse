package com.ssafy.synapse.ai.client;

import com.ssafy.synapse.ai.dto.ClusterInferRequest;
import com.ssafy.synapse.ai.dto.ClusterInferResponse;
import com.ssafy.synapse.global.exception.BusinessException;
import com.ssafy.synapse.global.exception.ErrorCode;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatusCode;
import org.springframework.stereotype.Component;
import org.springframework.web.reactive.function.client.WebClient;
import java.time.Duration;
import java.util.concurrent.TimeoutException;

@Component
@RequiredArgsConstructor
public class ClusterClient {

    private final WebClient webClient;

    @Value("${ai.server.url}")
    private String aiServerUrl;

    @Value("${ai.server.api-key}")
    private String apiKey;

    public ClusterInferResponse inferPublicCluster(Long noteId) {

        ClusterInferRequest request = new ClusterInferRequest(noteId);

        ClusterInferResponse response = webClient.post()
                .uri(aiServerUrl + "/cluster/public/infer")
                .header("X-API-KEY", apiKey)
                .bodyValue(request)
                .retrieve()
                .onStatus(HttpStatusCode::isError, res ->
                        res.bodyToMono(String.class)
                                .map(body -> new BusinessException(ErrorCode.AI_SERVER_ERROR, body))
                )
                .bodyToMono(ClusterInferResponse.class)
                .timeout(Duration.ofSeconds(3))
                .onErrorMap(
                        TimeoutException.class,
                        ex -> new BusinessException(ErrorCode.AI_SERVER_TIMEOUT)
                )
                .block(); // 지금은 동기 처리 (실시간 UX)

        if (response == null || response.getClusterId() == null) {
            throw new BusinessException(ErrorCode.AI_INVALID_RESPONSE);
        }

        return response;
    }
}
