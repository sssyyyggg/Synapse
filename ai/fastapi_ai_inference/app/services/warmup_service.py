import time
from statistics import mean

from app.services.summary_service import SummaryService
from app.services.embed_service import EmbedService


class WarmupService:
    def __init__(
        self,
        *,
        summary_service: SummaryService,
        embed_service: EmbedService,
        runs: int = 10,
    ):
        self.summary_service = summary_service
        self.embed_service = embed_service
        self.runs = runs

    def run(self) -> None:
        dummy_title = "Synapse warmup"
        dummy_content = (
            "이 문서는 서버 기동 직후 모델 warmup을 수행하기 위한 더미 노트입니다. "
            "노트 요약과 임베딩 생성을 반복하여 실제 요청 전에 GPU 및 모델 상태를 안정화합니다."
            "이 문서는 서버 기동 직후 모델 warmup을 수행하기 위한 더미 노트입니다. "
            "노트 요약과 임베딩 생성을 반복하여 실제 요청 전에 GPU 및 모델 상태를 안정화합니다."
            "이 문서는 서버 기동 직후 모델 warmup을 수행하기 위한 더미 노트입니다. "
            "노트 요약과 임베딩 생성을 반복하여 실제 요청 전에 GPU 및 모델 상태를 안정화합니다."
            "이 문서는 서버 기동 직후 모델 warmup을 수행하기 위한 더미 노트입니다. "
            "노트 요약과 임베딩 생성을 반복하여 실제 요청 전에 GPU 및 모델 상태를 안정화합니다."
            "이 문서는 서버 기동 직후 모델 warmup을 수행하기 위한 더미 노트입니다. "
            "노트 요약과 임베딩 생성을 반복하여 실제 요청 전에 GPU 및 모델 상태를 안정화합니다."
            "이 문서는 서버 기동 직후 모델 warmup을 수행하기 위한 더미 노트입니다. "
            "노트 요약과 임베딩 생성을 반복하여 실제 요청 전에 GPU 및 모델 상태를 안정화합니다."
            "이 문서는 서버 기동 직후 모델 warmup을 수행하기 위한 더미 노트입니다. "
            "노트 요약과 임베딩 생성을 반복하여 실제 요청 전에 GPU 및 모델 상태를 안정화합니다."
            "이 문서는 서버 기동 직후 모델 warmup을 수행하기 위한 더미 노트입니다. "
            "노트 요약과 임베딩 생성을 반복하여 실제 요청 전에 GPU 및 모델 상태를 안정화합니다."
            "이 문서는 서버 기동 직후 모델 warmup을 수행하기 위한 더미 노트입니다. "
            "노트 요약과 임베딩 생성을 반복하여 실제 요청 전에 GPU 및 모델 상태를 안정화합니다."
            "이 문서는 서버 기동 직후 모델 warmup을 수행하기 위한 더미 노트입니다. "
            "노트 요약과 임베딩 생성을 반복하여 실제 요청 전에 GPU 및 모델 상태를 안정화합니다."
            "이 문서는 서버 기동 직후 모델 warmup을 수행하기 위한 더미 노트입니다. "
            "노트 요약과 임베딩 생성을 반복하여 실제 요청 전에 GPU 및 모델 상태를 안정화합니다."
            "이 문서는 서버 기동 직후 모델 warmup을 수행하기 위한 더미 노트입니다. "
            "노트 요약과 임베딩 생성을 반복하여 실제 요청 전에 GPU 및 모델 상태를 안정화합니다."
            "이 문서는 서버 기동 직후 모델 warmup을 수행하기 위한 더미 노트입니다. "
            "노트 요약과 임베딩 생성을 반복하여 실제 요청 전에 GPU 및 모델 상태를 안정화합니다."
            "이 문서는 서버 기동 직후 모델 warmup을 수행하기 위한 더미 노트입니다. "
            "노트 요약과 임베딩 생성을 반복하여 실제 요청 전에 GPU 및 모델 상태를 안정화합니다."
            "이 문서는 서버 기동 직후 모델 warmup을 수행하기 위한 더미 노트입니다. "
            "노트 요약과 임베딩 생성을 반복하여 실제 요청 전에 GPU 및 모델 상태를 안정화합니다."
        )

        print("=" * 80)
        print("[WARMUP] start")

        summary_times = []
        embed_times = []
        for i in range(1, self.runs + 1):
            t0 = time.perf_counter()
            summary = self.summary_service.summarize(title=dummy_title, content=dummy_content)
            dt = time.perf_counter() - t0
            summary_times.append(dt)
            print(f"[WARMUP][summary] run={i}/{self.runs}, elapsed={dt:.4f}s")

        
            t1 = time.perf_counter()
            _ = self.embed_service.embed(title=dummy_title, content=summary)
            dt2 = time.perf_counter() - t1
            embed_times.append(dt2)
            print(f"[WARMUP][embedding] run={i}/{self.runs}, elapsed={dt2:.4f}s")

        print(f"[WARMUP][summary] avg={mean(summary_times):.4f}s")
        print(f"[WARMUP][embedding] avg={mean(embed_times):.4f}s")
        print("[WARMUP] done")
        print("=" * 80)