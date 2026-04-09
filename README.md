<img width="2928" height="352" alt="logo" src="https://github.com/user-attachments/assets/4000792d-ffa9-45fc-ac3d-8f66be1b9b83" />

# Synapse

Synapse는 개인 메모를 그래프 기반 지식 워크스페이스로 확장하는 서비스입니다.  
사용자는 메모를 작성하고, 공개 노트를 자신의 워크스페이스에 가져오고, 노트 간 연결을 그래프로 탐색하며, AI를 통해 노트 요약·임베딩·클러스터링·확장 추천·LLM 응답 생성 기능을 사용할 수 있습니다.

## Why Synapse?

Synapse는 단순한 메모 저장 서비스가 아니라, 사용자의 지식 구조를 분석하고 확장하는 사고 확장 엔진입니다.

기존 메모 서비스가 정보를 "기록"하는 데 집중한다면, Synapse는 기록된 정보들을 연결하고, 구조화하고, 새로운 인사이트로 재구성하는 데 초점을 둡니다.

## 해결하려는 문제

기존 메모 서비스는 다음 한계를 가집니다.

- 정보는 쌓이지만 서로 연결되지 않음
- 시간이 지나면 맥락을 잃고 파편화됨
- 많은 노트 속에서 의미 있는 관계를 찾기 어려움

결과적으로 사용자는 기록은 했지만 활용하지 못하는 상태에 머물기 쉽습니다.

## Synapse의 핵심 접근 방식

Synapse는 아래 3단계를 통해 이 문제를 해결합니다.

### 1. 자동 연결

- 노트를 요약, 임베딩하여 벡터화
- 유사도를 기반 mutual kNN으로 노트 간 연결 생성
- Threshold 기반으로 최소한의 lower bound 연결 유지

사용자가 직접 정리하지 않아도 지식 네트워크가 자동으로 형성됩니다.

### 2. 그래프 기반 탐색

- 노트를 그래프로 시각화
- 클러스터 단위로 사고 흐름 파악
- 수동 연결과 자동 연결을 함께 제공

사용자는 "내가 무엇을 알고 있는지"를 직관적으로 이해할 수 있습니다.

### 3. AI 기반 인사이트 생성

- 클러스터 내 핵심 노트 추출
- 클러스터로 관련 노트들을 시각화 및 선택 
- LLM을 통해 새로운 아이디어 생성

단순 요약을 넘어서 실행 가능한 아이디어 생성까지 확장합니다.

## 사용자 경험 흐름

1. 기록  
   사용자가 노트를 작성하고 저장합니다.
2. 자동 분석  
   임베딩과 요약을 생성하고, 유사도 기반 연결과 클러스터링을 수행합니다.
3. 시각화  
   개인 지식 그래프를 통해 구조를 확인합니다.
4. 확장  
   유사한 public 노트를 탐색하고 워크스페이스를 확장합니다.
5. 인사이트 도출  
   선택한 노트를 기반으로 AI가 답변을 생성하고, 이를 새 노트로 저장할 수 있습니다.

이 흐름을 통해 기록 → 연결 → 탐색 → 확장 → 창조 사이클이 완성됩니다.

## Synapse의 차별점

### 1. 기록이 아닌 지식 네트워크

노트 단위가 아니라 그래프 단위로 사고를 관리합니다.

### 2. 실시간 + 배치 하이브리드 구조

- 개인 노트는 FastAPI 기반 실시간 처리
- 공개 노트는 Spark 기반 대규모 배치 분석

성능과 확장성을 동시에 확보하는 구조입니다.

### 3. 탐색적 연결 구조

- 자동 추천 Candidate Edge
- 사용자 확정 Manual Edge

시스템과 사용자가 함께 지식 구조를 다듬는 협업형 모델입니다.

### 4. 맥락 기반 AI

개별 노트가 아니라 연결된 노트 집합과 클러스터 맥락을 바탕으로 답변을 생성합니다.

더 깊이 있는 결과를 제공하는 것이 목표입니다.

## 궁극적인 목표

Synapse는 사용자의 지식을 구조화하고, 사고 패턴을 분석하며, 새로운 아이디어를 도출하는 개인 맞춤형 지식 증폭 시스템을 지향합니다.


## 실제 Synapse 화면
- 접속 시 메인 화면입니다.
  
   <img width="2879" height="1458" alt="1" src="https://github.com/user-attachments/assets/91eab1c8-3766-4ffb-9e11-90a8049cdb72" />

- 일반 회원가입, 로그인과 카카오 및 구글 로그인을 지원합니다.

   <img width="2879" height="1456" alt="2" src="https://github.com/user-attachments/assets/4a1701a0-083f-46f8-8a6b-e06fb88376ed" />

- 메인 워크스페이스 화면입니다.

   <img width="2879" height="1460" alt="3" src="https://github.com/user-attachments/assets/5d7430fd-1260-46ae-b20e-5c8f12112204" />

- 퍼블릭 검색창을 통해 타 유저의 공개 노트를 검색할 수 있습니다.

   <img width="2879" height="1450" alt="4" src="https://github.com/user-attachments/assets/8daad3d6-77b8-4a51-b6ad-be1c695ff288" />

- 하나의 노트를 클릭하면 상세보기, 삭제, 공개범위 변경, 확장 기능 등을 제공합니다.

   <img width="2879" height="1464" alt="5" src="https://github.com/user-attachments/assets/01c8a1d4-c3e1-4756-a540-38d3b5d33391" />

- 사이드 보기로 노트를 자세히 볼 수 있습니다.

   <img width="2879" height="1453" alt="6" src="https://github.com/user-attachments/assets/fac430cc-f3f5-4f51-adf8-d61c0dba57a4" />

- 특정 노트를 선택하여 확장 기능을 실행하면, 선택된 노트와 관련된 타 유저들의 공개 노트를 볼 수 있습니다.
   
   <img width="2879" height="1451" alt="7" src="https://github.com/user-attachments/assets/f68aa22e-81f4-4935-add7-ccdf00a4a163" />

- 타 유저의 노트를 선택하여 내 워크스페이스로 가져올 수 있습니다. 복사된 노트는 수동 간선으로 연결됩니다.

   <img width="2879" height="1452" alt="8" src="https://github.com/user-attachments/assets/4e118c0f-775a-4e5d-8f34-5c475af5317a" />

- 내 워크스페이스에서 노트 여러 개를 선택하여 LLM에 프롬프트와 함께 넘길 수 있습니다.

   <img width="2879" height="1459" alt="9" src="https://github.com/user-attachments/assets/43c5e714-46a6-4697-af81-bad33a7b07d0" />

- LLM의 응답은 내 워크스페이스에 새 노트로 저장됩니다.

   <img width="2879" height="1458" alt="10" src="https://github.com/user-attachments/assets/65818717-57e5-442d-90bb-f7dc8babad3f" />



<br>

<hr>

## 개요

Synapse는 크게 5개 축으로 구성됩니다.

- `fe`: React + Vite 기반 프론트엔드 워크스페이스
- `be`: Spring Boot 기반 메인 API 서버
- `ai`: FastAPI 기반 AI/sLLM/클러스터링 서비스
- `data-pipeline`: Spark/Hadoop/Kafka 기반 배치 파이프라인
- `infra`, `data`: Docker Compose 기반 운영/로컬 인프라 정의

## 핵심 기능

- 카테고리 기반 메모 작성, 수정, 삭제, 공개/비공개 전환
- 개인 메모 그래프 시각화 및 수동 연결/해제
- 공개 노트 탐색 후 개인 워크스페이스로 append
- 그래프 확장 추천과 관련 노트 탐색
- 노트 임베딩 기반 개인/공개 클러스터링
- 다중 노트 선택 후 LLM 응답 생성 및 새 노트 저장
- 이메일 비밀번호 재설정, JWT 로그인, OAuth2 로그인

## 서비스 구성

| 영역 | 역할 | 주요 기술 |
| --- | --- | --- |
| Frontend | 그래프/에디터/검색/LLM 패널 UI | React, TypeScript, Vite, React Query, Zustand, D3, TipTap |
| Backend | 인증, 노트, 카테고리, 그래프, 확장 API | Spring Boot, Spring Security, JPA, Redis, Kafka, QueryDSL |
| AI Personal | 개인 노트 임베딩 이벤트 소비, 유사도 edge/클러스터 계산 | FastAPI, SQLAlchemy, Kafka |
| AI Public | 공개 노트 클러스터 배정, 확장 계산 API | FastAPI, SQLAlchemy |
| AI Inference | 임베딩/요약 생성 GPU 워커 | FastAPI, Transformers, Sentence-Transformers, vLLM, Kafka |
| LLM App | 노트 묶음에 대한 답변 Job API | FastAPI, SQLAlchemy, OpenAI SDK |
| Data Pipeline | Spark 배치, Kafka, HDFS 기반 공개 클러스터링 파이프라인 | Spark, Hadoop, Kafka, MySQL |
| Infra | MySQL, Redis, Kafka, phpMyAdmin, Jenkins, Portainer | Docker Compose |

## 디렉터리 구조

```text
.
├─ fe/                  # 사용자 워크스페이스 UI
├─ be/                  # 메인 백엔드 API
├─ ai/
│  ├─ fastapi_personal/ # 개인 그래프 계산 서비스 + 배치
│  ├─ fastapi_public/   # 공개 노트 확장/클러스터 API
│  ├─ fastapi_ai_inference/ # 임베딩/요약 생성 GPU 워커
│  ├─ fastapi_llm_app/  # 노트 답변 Job API
│  ├─ embedding_analysis/
│  └─ summarization_analysis/
├─ data-pipeline/       # Spark/Hadoop/Kafka 배치 파이프라인
├─ data/
│  └─ hadoop/           # 로컬 Hadoop/Spark 실험용 Compose
└─ infra/               # 공통 인프라 / 운영 관리 도구 Compose
```

## 기능 흐름

### 1. 메모 작성과 그래프 반영

1. 사용자가 프론트 워크스페이스에서 노트를 작성합니다.
2. `be`가 노트/카테고리/공개 여부를 저장합니다.
3. AI 임베딩 생성 파이프라인이 노트 요약 및 임베딩을 생성합니다.
4. `fastapi_personal`이 Kafka 이벤트를 소비해 개인 edge와 cluster를 갱신합니다.
5. 프론트에서 개인 그래프를 다시 조회해 시각화합니다.

### 2. 공개 노트 확장

1. 사용자가 그래프에서 특정 노트를 기준으로 확장을 요청합니다.
2. `be`가 `fastapi_public`에 확장 edge 계산을 요청합니다.
3. 공개 노트 후보와 클러스터 기반 결과를 받아 UI에 표시합니다.
4. 사용자가 선택한 공개 노트를 append하면 개인 워크스페이스에 편입됩니다.

### 3. LLM 응답 생성

1. 사용자가 하나 이상의 노트를 선택합니다.
2. 프론트가 `fastapi_llm_app`에 답변 Job을 생성합니다.
3. 작업 완료까지 polling 합니다.
4. 생성된 답변을 새 노트로 저장하고 선택 노트들과 연결할 수 있습니다.

## 주요 모듈 상세

### Frontend (`fe`)

- 라우트: 랜딩, OAuth redirect, 비밀번호 재설정, `/app` 워크스페이스
- 워크스페이스 주요 요소
  - 사이드바 카테고리/노트 목록
  - 개인 그래프 뷰
  - 관련 노트 그래프 뷰
  - TipTap 기반 에디터
  - 글로벌 검색 바
  - LLM 하단 패널

실행:

```bash
cd fe
npm install
npm run dev
```

기본 스크립트:

- `npm run dev`
- `npm run build`
- `npm run lint`
- `npm run preview`

### Backend (`be`)

주요 API 범주:

- 인증: 회원가입, 로그인, 로그아웃, 이메일 중복 확인, 비밀번호 재설정
- 사용자: 조회, 수정, 삭제
- 노트: 생성/조회/수정/삭제, 공개 노트 검색, append, 일괄 삭제
- 카테고리: 목록/생성/삭제/노트 묶음 조회
- 그래프: 개인 그래프 조회, 수동 연결/해제
- 확장: 공개 노트 기반 expand, expand append

기술 포인트:

- Java 17
- Spring Boot 3
- Spring Security + JWT + OAuth2
- MySQL + JPA + QueryDSL
- Redis
- Kafka
- Swagger/OpenAPI

실행:

```bash
cd be
./gradlew bootRun
```

Windows:

```powershell
cd be
.\gradlew.bat bootRun
```

테스트:

```bash
cd be
./gradlew test
```

### AI Services (`ai`)

#### `fastapi_personal`

- `embedding-generated` 이벤트 소비
- 개인 유사도 edge 계산
- 사용자별 클러스터 재구성
- 시작 시 backfill 지원
- 관리용 재클러스터링 API 제공

실행:

```bash
cd ai/fastapi_personal
docker compose up -d --build
```

#### `fastapi_public`

- 공개 노트 확장 계산 API
- 공개 노트 최근접 클러스터 배정 API
- 옵션으로 startup backfill 수행

실행:

```bash
cd ai/fastapi_public
docker compose up -d --build
```

#### `fastapi_ai_inference`

- MySQL/Kafka 연결 점검 후 시작
- 임베딩 모델과 요약 모델 로드
- Kafka ingest worker + GPU worker 실행
- 임베딩/요약 백필 지원

주요 라이브러리:

- `transformers`
- `sentence-transformers`
- `vllm`
- `peft`
- `aiokafka`

예시 실행:

```bash
# 터널링으로 Kafka 길 뚫기 
autossh -M 0 -N \
  -i ~/.ssh/J14A203T.pem \
  -o "ServerAliveInterval 30" \
  -o "ServerAliveCountMax 3" \
  -o "ExitOnForwardFailure yes" \
  -L 19093:127.0.0.1:19093 \
  ubuntu@j14a203a.p.ssafy.io

# 터널링으로 MySQL 길 뚫기
autossh -M 0 -N \
  -i ~/.ssh/J14A203T.pem \
  -o "ServerAliveInterval 30" \
  -o "ServerAliveCountMax 3" \
  -o "ExitOnForwardFailure yes" \
  -L 23306:127.0.0.1:13306 \
  ubuntu@j14a203.p.ssafy.io

# 터널링 접속 가능 확인
nc -vz 127.0.0.1 19093
nc -vz 127.0.0.1 23306

# fastapi_ai_inference 내의 .venv 활성화
source .venv/bin/activate

# dependency 설치
pip install torch==2.9.0 --index-url https://download.pytorch.org/whl/cu129
pip install -r requirements.txt

# 실행
sh run.sh

```

#### `fastapi_llm_app`

- 노트 답변 Job 생성 API
- Job 상태 조회 API
- 비동기 워커를 통해 결과 생성

실행:

```bash
cd ai/fastapi_llm_app
docker compose up -d --build
```

### Data Pipeline (`data-pipeline`)

- Hadoop NameNode/DataNode
- Kafka + Kafka UI
- Spark Master/Worker
- 공개 노트 클러스터링 Spark Job
- MySQL 데이터를 읽고 HDFS snapshot + KMeans 결과를 staging table에 적재

실행:

```bash
cd data-pipeline
docker compose up -d --build
```

### Infra (`infra`, `data`)

`infra/docker-compose.yml`

- MySQL
- Redis
- Backend 이미지
- Frontend 이미지
- phpMyAdmin

`infra/docker-compose.mgmt.yml`

- Jenkins
- Portainer

`data/hadoop/docker-compose.yml`

- 로컬 실험용 Hadoop + Spark 구성

## 로컬 실행 순서

가장 단순한 개발 순서는 아래와 같습니다.

1. Docker 네트워크 생성
2. MySQL, Redis, Kafka 등 기반 인프라 기동
3. Backend 실행
4. 필요한 AI 서비스 실행
5. Frontend 실행

예시:

```bash
docker network create synapse-net
```

```bash
cd infra
docker compose up -d
```

```bash
cd be
./gradlew bootRun
```

```bash
cd ai/fastapi_personal
docker compose up -d --build
```

```bash
cd ai/fastapi_public
docker compose up -d --build
```

```bash
cd ai/fastapi_llm_app
docker compose up -d --build
```

```bash
cd fe
npm run dev
```

## 환경 파일

각 모듈은 별도의 환경 파일 또는 예시 파일을 사용합니다.

- `infra/.envExample`
- `data-pipeline/.envExample`
- `ai/.env_example`
- `be/.env`



## 주요 포트

| 서비스 | 포트 |
| --- | --- |
| Frontend dev (Vite) | 기본 `5173` |
| Backend | `8080` |
| MySQL | `13306` |
| Redis | `16379` |
| phpMyAdmin | `18081` |
| Kafka UI | `18082` |
| Personal AI | `18001`, `18002`, `18003` |
| Public AI | `18011`, `18012`, `18013` |
| Note LLM | `18004` |
| Hadoop NameNode UI | `19870` |
| Spark Master UI | `18080` |

## 대표 API

### Backend

- `POST /api/auth/signup`
- `POST /api/auth/login`
- `POST /api/auth/password/reset-request`
- `POST /api/auth/password/reset`
- `GET /api/categories`
- `GET /api/notes/personal`
- `GET /api/notes/public`
- `POST /api/notes/public/append`
- `GET /api/graph/personal/{userId}`
- `POST /api/graph/link`
- `POST /api/graph/unlink`
- `POST /api/expand`
- `POST /api/expand/append`

### AI

- `GET /health`
- `POST /api/ai/public/expand`
- `POST /api/ai/public/infer-cluster`
- `POST /api/notes/answer/jobs`
- `GET /api/notes/answer/jobs/{job_id}`

## 기술 스택

### Frontend

- React 18
- TypeScript
- Vite
- TanStack Query
- Zustand
- D3
- TipTap
- Three.js / react-three-fiber

### Backend

- Java 17
- Spring Boot
- Spring Security
- JPA / QueryDSL
- MySQL
- Redis
- Kafka

### AI / Data

- Python
- FastAPI
- SQLAlchemy
- Kafka / aiokafka
- Transformers
- Sentence-Transformers
- vLLM
- Spark
- Hadoop HDFS

## 운영 관련 파일

- `fe/Jenkinsfile`
- `be/Jenkinsfile`
- `data-pipeline/Jenkinsfile`
- `fe/Dockerfile`
- `be/Dockerfile`
- `ai/*/deployment/Dockerfile`

CI/CD 및 운영 도구까지 저장소 안에서 함께 관리하는 구조입니다.
