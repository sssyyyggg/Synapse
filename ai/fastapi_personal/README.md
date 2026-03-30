# FastAPI Personal Calculation Service

개인 노트 기반의 **유사도 그래프(edge)** 와 **클러스터(cluster)** 를 관리하는 FastAPI 서버입니다.  
이 서비스는 사용자가 새 노트를 생성하고, AI 서버가 해당 노트의 embedding을 만든 뒤 Kafka 이벤트를 발행하면 이를 수신하여 다음 작업을 수행합니다.

- 새 노트와 기존 노트 간 유사도 계산
- 개인별 edge session 갱신
- 자동 연결 여부(`is_auto_connected`) 판정
- 활성 cluster session 기준으로 새 노트의 cluster 추론 및 배정
- 배치 기반 KMeans 재학습
- 클러스터링 완료 / 유사도 계산 완료 이벤트 재발행

---

## 1. 서비스 목적

이 서비스의 목적은 사용자의 노트들을 단순 저장하는 것을 넘어서,  
**노트 간 관계를 그래프로 표현하고**, **비슷한 노트끼리 군집화**하여  
개인 지식 네트워크를 구성하는 것입니다.

핵심 역할은 아래 두 가지입니다.

1. **실시간 증분 처리**
   - 새 노트 embedding이 생성될 때마다
   - 기존 노트들과의 유사도를 계산하고
   - 그래프 edge를 갱신하며
   - 현재 활성화된 cluster session 기준으로 새 노트를 적절한 cluster에 배정

2. **주기적 재학습 및 초기 보정**
   - 사용자별 전체 embedding을 다시 모아
   - KMeans clustering을 재실행하고
   - 최신 cluster session, cluster, note-cluster mapping을 재구성
   - 서비스 초기 상태에서 cluster가 없는 노트 비율이 높으면 우선 cluster를 생성

---

## 2. 전체 구조

이 서비스는 크게 두 프로세스로 구성됩니다.

### 2.1 personal-service
FastAPI 서버입니다.

주요 기능:
- `/health` 헬스 체크
- Kafka consumer 실행
- `embedding-generated` 이벤트 수신
- 유사도 계산
- cluster 추론
- `similarity-edge-generated` 이벤트 발행

### 2.2 clustering-batch
배치 전용 프로세스입니다.

주요 기능:
- 주기적으로 사용자별 clustering 필요 여부 검사
- 필요 시 KMeans 재학습 또는 최초 cluster 생성
- `clustering_session`, `cluster`, `note_cluster_mapping` 갱신
- `cluster-session-completed` 이벤트 발행

---

## 3. 핵심 동작 흐름

## 3.1 실시간 처리: `embedding-generated`

AI 서버가 새 노트의 embedding 생성을 완료하면 Kafka로 아래 이벤트를 발행합니다.

- Topic: `embedding-generated`

이 서비스를 통해 수행되는 작업은 다음과 같습니다.

### Step 1. 이벤트 수신
`personal-service` 가 Kafka consumer로 `embedding-generated` 이벤트를 수신합니다.

이벤트 예시:
```json
{
  "event_id": "evt-123",
  "event_type": "embedding-generated",
  "user_id": 1,
  "note_id": 101,
  "occurred_at": "2026-03-23T12:00:00"
}
```

### Step 2. 현재 활성 cluster session 조회
해당 사용자의 `clustering_session` 중 `is_active = 1` 인 최신 세션을 조회합니다.

- 세션이 존재한다고 가정하고 동작
- 해당 세션에 속한 `cluster` centroid들을 불러옴

### Step 3. 새 노트 cluster 추론
새 노트 embedding과 각 centroid 간 거리를 계산하여  
가장 가까운 cluster를 선택합니다.

결과는 `note_cluster_mapping`에 반영됩니다.

### Step 4. edge session 처리
이후 해당 사용자의 `edge_session` 상태에 따라 두 가지로 나뉩니다.

#### 경우 A. 기존 active edge session이 없는 경우
최초 그래프 생성으로 간주합니다.

- 해당 user의 전체 note embedding 조회
- 모든 note pair 조합에 대해 유사도 계산
- 새 `edge_session` 생성
- `edge` 테이블에 전체 edge 저장
- 최신 session만 `is_active = 1` 유지

#### 경우 B. 기존 active edge session이 있는 경우
증분 갱신으로 처리합니다.

- 새 노트와 기존 노트들 간 유사도만 계산
- 기존 active session 비활성화
- 새 `edge_session` 생성
- 기존 edge snapshot 복제
- 새 note 관련 edge만 추가
- 최신 session만 `is_active = 1` 유지

### Step 5. 자동 연결 여부 판정
각 edge는 `is_auto_connected` 값을 가집니다.

현재 정책은 다음과 같습니다.

- **모든 유사도 계산 결과를 edge로 저장**
- `is_auto_connected` 기본값은 `True`
- 단, `manual_connect`, `manual_disconnect` 테이블에 해당 note pair가 존재하면 `False`
- note1 / note2 순서는 항상 정규화하여 비교

즉, 현재는 **similarity cutoff로 edge를 걸러내지 않습니다.**  
모든 노트쌍 유사도를 저장하고, 자동 연결 여부만 별도로 관리합니다.

### Step 6. 결과 이벤트 발행
유사도 계산 완료 후 아래 이벤트를 다시 Kafka에 발행합니다.

- Topic: `similarity-edge-generated`

예시:
```json
{
  "event_id": "evt-123",
  "event_type": "similarity-edge-generated",
  "user_id": 1,
  "note_id": 101,
  "edge_session_id": 55,
  "mode": "incremental",
  "new_edge_count": 12,
  "occurred_at": "2026-03-23T12:00:00"
}
```

---

## 3.2 배치 처리: clustering batch

배치 프로세스는 crontab + supercronic 으로 주기적으로 실행됩니다.

### Step 1. 사용자별 clustering 필요 여부 확인
배치 프로세스는 embedding이 존재하는 사용자 목록을 조회하고,  
각 사용자에 대해 clustering이 필요한지 확인합니다.

현재 주요 조건은 아래와 같습니다.

#### 조건 A. active clustering session이 없는 경우
- 해당 user의 `clustering_session`이 아직 없으면 최초 생성 필요

#### 조건 B. cluster 미할당 노트 비율이 높은 경우
서비스 초기에는 다음 상태가 존재할 수 있습니다.

- note 존재
- embedding 존재
- 하지만 `note_cluster_mapping`이 아직 없음

이 경우 user별로 **embedding이 있는 전체 note 대비 cluster 미할당 note 비율**을 계산하고,  
그 비율이 일정 기준 이상이면 cluster 생성이 필요하다고 판단합니다.

예:
- `unmapped_ratio >= 0.3`

#### 조건 C. 기존 재학습 조건 충족
초기 cluster가 이미 존재하는 상태에서는 이후 다음과 같은 조건으로 재학습할 수 있습니다.

- 마지막 session 이후 일정 수 이상 노트 증가
- 현재 코드상 정의된 재학습 조건 충족

### Step 2. user 단위 KMeans 재학습
재학습이 필요하면 해당 user의 모든 노트 embedding을 가져와 KMeans를 수행합니다.

현재 학습 데이터:
- `note_embedding.embed1`

즉, 현재 cluster는 **노트 embedding 기반 KMeans 결과**입니다.

또한 노트가 1개뿐인 경우에도 cluster 1개를 생성할 수 있도록 처리합니다.

### Step 3. session / cluster / mapping 갱신
재학습 결과를 바탕으로 아래를 갱신합니다.

- `clustering_session`
  - 해당 user의 최신 세션만 `is_active = 1`
  - 이전 세션은 `0`
- `cluster`
  - 새 centroid 저장
- `note_cluster_mapping`
  - 각 note의 cluster assignment 저장

### Step 4. 완료 이벤트 발행
배치 완료 후 Kafka로 아래 이벤트를 발행합니다.

- Topic: `cluster-session-completed`

예시:
```json
{
  "event_id": "cluster-session-completed-1-20",
  "event_type": "cluster-session-completed",
  "user_id": 1,
  "session_id": 20,
  "cluster_count": 3,
  "assigned_count": 15,
  "occurred_at": "2026-03-23T12:30:00"
}
```

---

## 4. 세션 기반 스냅샷 구조

이 서비스는 edge와 cluster를 **세션 기반 스냅샷 구조**로 관리합니다.

### 4.1 clustering_session
클러스터링 결과의 버전입니다.

- 사용자별 여러 session이 존재할 수 있음
- 최신 session만 `is_active = 1`
- 각 session은 여러 `cluster`를 가짐

### 4.2 edge_session
유사도 그래프 결과의 버전입니다.

- 사용자별 여러 session이 존재할 수 있음
- 최신 session만 `is_active = 1`
- 각 session은 여러 `edge`를 가짐

이 구조를 사용하는 이유:
- 이전 버전 보존 가능
- 최신 결과만 활성화 가능
- 배치/실시간 갱신 시 일관성 유지 용이

---

## 5. 주요 테이블 역할

### `clustering_session`
사용자별 클러스터링 결과 세션 정보 저장

### `cluster`
세션별 centroid 정보 저장

### `note_cluster_mapping`
각 노트가 어떤 cluster에 속하는지 저장

### `edge_session`
사용자별 edge 그래프 세션 정보 저장

### `edge`
노트 쌍 간 유사도 및 자동 연결 여부 저장

### `manual_connect`
사용자가 수동으로 연결한 노트쌍 기록

### `manual_disconnect`
사용자가 수동으로 연결 해제한 노트쌍 기록

### `note_embedding`
노트별 embedding 저장

### `note`
기본 노트 메타데이터 저장

---

## 6. 자동 연결 정책

`edge.is_auto_connected` 는 현재 similarity cutoff 기반이 아닙니다.

판정 순서:
1. note pair 정규화 `(min(note1_id, note2_id), max(note1_id, note2_id))`
2. `manual_connect` 존재 여부 확인
3. `manual_disconnect` 존재 여부 확인
4. 둘 다 없으면 `True`

즉,
- 모든 유사도 계산 결과는 edge에 저장
- 자동 연결 여부는 **수동 개입 이력 유무**를 기준으로 제어
- 수동 개입 이력이 있는 edge는 자동 연결로 보지 않음

---

## 7. Kafka Topics

이 서비스가 사용하는 Kafka topic은 다음과 같습니다.

### consume
- `embedding-generated`

### produce
- `similarity-edge-generated`
- `cluster-session-completed`

---

## 8. 디렉터리 개요

예시 구조:

```text
app/
├── batch/
│   ├── clustering_batch_service.py
│   └── run_clustering_batch.py
├── consumers/
│   └── embedding_generated_consumer.py
├── core/
│   ├── config.py
│   └── database.py
├── models/
│   ├── cluster.py
│   ├── clustering_session.py
│   ├── edge.py
│   ├── edge_session.py
│   ├── manual_connect.py
│   ├── manual_disconnect.py
│   ├── note.py
│   ├── note_cluster_mapping.py
│   └── note_embedding.py
├── producers/
│   └── kafka_producer.py
├── repositories/
│   ├── batch_repository.py
│   ├── clustering_repository.py
│   ├── edge_repository.py
│   └── note_repository.py
├── schemas/
│   └── events.py
├── services/
│   ├── clustering_service.py
│   ├── kmeans_service.py
│   ├── personal_analysis_service.py
│   └── similarity_service.py
└── main.py
```

---

## 9. 실행 환경

### 기술 스택
- FastAPI
- SQLAlchemy
- MySQL
- Kafka
- aiokafka
- numpy
- scikit-learn

### Python / dependencies
- Python 3.13
- aiokafka 0.12.0

---

## 10. 배포 구조

이 서비스는 **기존 EC2 내부 인프라**에 추가되는 형태를 가정합니다.

이미 EC2에 다음이 떠 있다고 가정:
- BE
- FE
- Kafka
- MySQL

이 서비스는 해당 인프라를 새로 띄우는 것이 아니라,  
기존 Kafka/MySQL에 연결되는 **보조 계산 서버**로 동작합니다.

배포 컨테이너:
- `personal-service`
- `clustering-batch`

즉, compose 안에 Kafka/MySQL을 재생성하지 않고  
기존 Docker network에 연결하여 사용합니다.

---

## 11. 환경 변수 예시

```env
APP_HOST=0.0.0.0
APP_PORT=8002

DB_HOST=<mysql_container_name>
DB_PORT=3306
DB_USER=user
DB_PASSWORD=password
DB_NAME=synapse_db

KAFKA_BOOTSTRAP_SERVERS=<kafka_container_name>:9092
KAFKA_EMBEDDING_TOPIC=embedding-generated
KAFKA_SIMILARITY_EDGE_TOPIC=similarity-edge-generated
KAFKA_CLUSTER_SESSION_COMPLETED_TOPIC=cluster-session-completed
KAFKA_GROUP_ID=personal-service-group
```

---

## 12. 실행 방법

### FastAPI 서버 실행
```bash
uvicorn app.main:app --host 0.0.0.0 --port 8002
```

### 배치 수동 실행
```bash
python -m app.batch.run_clustering_batch
```

### Docker Compose 실행
```bash
docker compose up -d --build
```

---

## 13. 헬스 체크

```http
GET /health
```

예시 응답:
```json
{
  "status": "ok",
  "service": "personal-calculation-service",
  "consume_topic": "embedding-generated",
  "produce_similarity_topic": "similarity-edge-generated",
  "produce_cluster_topic": "cluster-session-completed"
}
```

---

## 14. 요약

이 서비스는 사용자의 노트 임베딩을 바탕으로 다음 두 가지를 담당합니다.

1. **실시간 증분 계산**
   - 새 노트가 들어올 때 유사도 그래프 갱신
   - active cluster session 기준 cluster 추론
   - 결과 이벤트 재발행

2. **초기 보정 + 주기적 재학습**
   - cluster가 아직 없는 노트 비율이 높으면 우선 cluster 생성
   - 이후 사용자별 전체 embedding으로 KMeans clustering
   - 최신 cluster session / cluster / mapping 재구성
   - 완료 이벤트 발행

즉, 이 서비스는 Synapse에서  
**개인 지식 그래프와 개인 클러스터 구조를 유지·갱신하는 계산 엔진** 역할을 합니다.
