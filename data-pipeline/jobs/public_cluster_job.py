import os
import json
import math
import uuid
from datetime import datetime
from pyspark.sql import SparkSession
from pyspark.sql.functions import col, lit, udf
from pyspark.ml.linalg import Vectors, VectorUDT
from pyspark.ml.clustering import KMeans
from kafka import KafkaProducer

# =========================
# 1. 환경 및 카프카 설정
# =========================
MYSQL_HOST = os.getenv("MYSQL_HOST")
MYSQL_PORT = os.getenv("MYSQL_PORT", "3306")
MYSQL_USER = os.getenv("MYSQL_USER")
MYSQL_PW = os.getenv("MYSQL_PASSWORD")
MYSQL_DB = os.getenv("MYSQL_DATABASE")

if not all([MYSQL_HOST, MYSQL_USER, MYSQL_PW, MYSQL_DB]):
    print("❌ 에러: 필수 환경 변수(DB 접속 정보)가 설정되지 않았습니다.")
    exit(1)

# 카프카 브로커 주소 (Docker 내부 통신용)
KAFKA_SERVER = "synapse-kafka:29092"
# 스프링과 약속한 토픽 이름
TOPIC_NAME = "synapse-public-clustering-topic"

# 카프카 프로듀서 생성
producer = KafkaProducer(
    bootstrap_servers=[KAFKA_SERVER],
    value_serializer=lambda v: json.dumps(v).encode('utf-8')
)

def send_status(event_type, description):
    """
    스프링의 ClusteringEventDto 형식에 맞게 이벤트를 발행합니다.
    """
    # 중복 방지를 위한 고유 식별자 생성 (예: CLUSTER-START-20260322-1a2b3c)
    date_str = datetime.now().strftime('%Y%m%d')
    unique_id = uuid.uuid4().hex[:6]
    event_key = f"CLUSTER-{event_type.split('_')[-1]}-{date_str}-{unique_id}"
    
    # 💡 스프링의 ClusteringEventDto 필드명과 정확히 일치해야 합니다!
    message = {
        "eventKey": event_key,
        "eventType": event_type,         # 스프링 EventType Enum: PUBLIC_CLUSTERING_START / PUBLIC_CLUSTERING_DONE
        "entityType": "CLUSTER_BATCH",   # 스프링 EntityType Enum에 추가한 값
        "entityId": 0,                   # 특정 엔티티 ID가 없으므로 0 (또는 배치 실행 ID)
        "payload": json.dumps({"description": description, "timestamp": datetime.now().isoformat()})
    }
    
    try:
        producer.send(TOPIC_NAME, message)
        producer.flush()
        print(f"📡 Kafka Event Sent: [{event_type}] {description}")
    except Exception as e:
        print(f"❌ Kafka Event Send Failed: {e}")

# =========================
# 2. 메인 배치 로직
# =========================

# --- 🚀 시작 이벤트 발행 ---
send_status("PUBLIC_CLUSTERING_START", "Public Clustering 배치 작업이 시작되었습니다.")

MYSQL_URL = f"jdbc:mysql://{MYSQL_HOST}:{MYSQL_PORT}/{MYSQL_DB}?useSSL=false&serverTimezone=Asia/Seoul&allowPublicKeyRetrieval=true"
HDFS_SNAPSHOT_PATH = f"hdfs://synapse-namenode:9000/synapse/raw/note/dt={datetime.now().strftime('%Y-%m-%d')}"
JDBC_PROPS = {"user": MYSQL_USER, "password": MYSQL_PW, "driver": "com.mysql.cj.jdbc.Driver"}

spark = SparkSession.builder.appName("Synapse-KMeans-Batch").getOrCreate()
spark.sparkContext.setLogLevel("WARN")

try:
    # 1. MySQL 읽기
    # 💡 이전 에러를 반영하여 'Note' 대신 'note', 'Note_Embedding' 대신 'note_embedding' 소문자 사용 (서버 환경에 따라 대소문자 확인 필수)
    source_query = "(SELECT n.note_id, n.user_id, ne.embed1 FROM note n JOIN note_embedding ne ON n.note_id = ne.note_id WHERE n.visibility = 'PUBLIC' AND n.deleted_at IS NULL) AS src"
    df = spark.read.jdbc(url=MYSQL_URL, table=source_query, properties=JDBC_PROPS)

    row_count = df.count()
    if row_count == 0:
        print("⚠️ 클러스터링할 퍼블릭 노트 데이터가 없습니다. 종료합니다.")
        send_status("PUBLIC_CLUSTERING_DONE", "데이터 없음 - 클러스터링 조기 종료")
        spark.stop()
        exit(0)
    
    print(f"📊 총 {row_count}개의 데이터를 가져왔습니다.")

    # 2. HDFS 저장 (Parquet 스냅샷)
    df.write.mode("overwrite").parquet(HDFS_SNAPSHOT_PATH)
    print(f"💾 HDFS 스냅샷 저장 완료: {HDFS_SNAPSHOT_PATH}")

    # 3. KMeans 연산 준비 (JSON 문자열 벡터를 DenseVector로 변환)
    def to_vector(embed_str):
        if not embed_str:
            return Vectors.dense([])
        arr = json.loads(embed_str)
        return Vectors.dense([float(x) for x in arr])

    vector_udf = udf(to_vector, VectorUDT())
    feature_df = df.withColumn("features", vector_udf(col("embed1")))

    # 4. KMeans 실행
    # K값 동적 설정: 데이터가 100개당 1개의 군집 (최소 2개)
    k = max(2, math.ceil(row_count / 100))
    print(f"⚙️ KMeans 클러스터링 시작 (K={k})")
    
    kmeans = KMeans(k=k, seed=42, featuresCol="features", predictionCol="cluster_idx")
    model = kmeans.fit(feature_df)
    result_df = model.transform(feature_df)

    # 결과 로그
    print(f"✅ Clustering Complete. K={k}")
    
    # 5. TODO: 추후 계산된 result_df를 MySQL의 cluster 결과 테이블에 저장하는 로직 추가 필요
    # result_df.select(...).write.jdbc(...)

    # --- 🏁 완료 이벤트 발행 ---
    send_status("PUBLIC_CLUSTERING_DONE", f"Public Clustering 완료 (처리 데이터 수: {row_count}, K={k})")

except Exception as e:
    print(f"❌ 스파크 배치 작업 중 에러 발생: {e}")
    # 에러가 발생하더라도 스프링이 알 수 있게 카프카로 에러 상황 전송 (필요시 에러 이벤트 타입 추가 가능)
    send_status("PUBLIC_CLUSTERING_DONE", f"에러 발생으로 비정상 종료: {str(e)[:100]}")
    exit(1)

finally:
    spark.stop()