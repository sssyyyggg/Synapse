# Synapse HDFS Directory Structure

## 1. Overview

Synapse는 그래프 기반 노트 연결 시스템으로,
Spark 기반 데이터 처리를 통해 노트 간 유사도 계산과
그래프 클러스터링을 수행한다.

이를 위해 HDFS에 데이터 레이크 구조를 구성한다.

데이터 처리 흐름

MySQL → HDFS Raw → Staging → Feature → Result → MySQL

---

## 2. HDFS Root Structure

```
/synapse
   ├ raw
   ├ staging
   ├ feature
   └ result
```

각 레이어는 데이터 처리 단계에 따라 분리된다.

| Layer | 역할 |
|-----|-----|
| raw | MySQL 원본 데이터 저장 |
| staging | 데이터 정제 및 전처리 |
| feature | Spark 연산용 feature 데이터 |
| result | 그래프 및 클러스터 결과 |

---

## 3. Raw Layer

MySQL에서 수집한 데이터를 그대로 저장한다.

```
/synapse/raw
   ├ note
   ├ note_embedding
   └ user
```

Partition

```
dt=YYYY-MM-DD
```

Example

```
/synapse/raw/note/dt=2026-03-10
```

---

## 4. Staging Layer

데이터 정제 및 변환 단계.

```
/synapse/staging
   ├ note_clean
   └ embedding_clean
```

Processing

- NULL 처리
- 불필요 컬럼 제거
- JSON 파싱
- 데이터 타입 변환

---

## 5. Feature Layer

Spark 그래프 연산을 위한 Feature 데이터.

```
/synapse/feature
   ├ embedding_vector
   └ note_graph_feature
```

Embedding은 Spark 연산을 위해 vector 형태로 저장한다.

Example Schema

```
note_id
user_id
visibility
vector (array<float>)
```

---

## 6. Result Layer

Spark 계산 결과 저장.

```
/synapse/result
   ├ graph
   │    ├ similarity
   │    └ edge
   │
   └ clustering
        ├ cluster
        └ cluster_mapping
```

Example

```
note1_id
note2_id
similarity
```

---

## 7. File Format

Spark 처리 성능을 위해 Parquet 사용.

```
Parquet
```

Recommended file size

```
128MB ~ 512MB
```

---

## 8. Partition Strategy

| Data | Partition |
|-----|-----|
| Raw Data | dt |
| Private Graph | user_id |
| Public Graph | 균등 repartition |
| Feature Vector | dt |

---

## 9. HDFS Permission

```
/synapse        755
/synapse/raw    750
/synapse/staging 755
/synapse/feature 755
/synapse/result  755
```

---

## 10. Data Pipeline

```
MySQL
  ↓
HDFS Raw
  ↓
Spark Cleaning
  ↓
Feature Engineering
  ↓
Graph / Clustering
  ↓
MySQL
```