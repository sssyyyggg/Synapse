import os
import json
import math
import uuid
from datetime import datetime
from pyspark.sql import SparkSession
from pyspark.sql.functions import col, lit, udf
from pyspark.sql.types import StringType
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

KAFKA_SERVER = "synapse-kafka:29092"
TOPIC_NAME = "synapse-public-clustering-topic"

producer = KafkaProducer(
    bootstrap_servers=[KAFKA_SERVER],
    value_serializer=lambda v: json.dumps(v).encode('utf-8')
)

def send_status(event_type, description):
    date_str = datetime.now().strftime('%Y%m%d')
    unique_id = uuid.uuid4().hex[:6]
    event_key = f"CLUSTER-{event_type.split('_')[-1]}-{date_str}-{unique_id}"
    
    message = {
        "eventKey": event_key,
        "eventType": event_type,
        "entityType": "CLUSTER_BATCH",
        "entityId": 0,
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

send_status("PUBLIC_CLUSTERING_START", "Public Clustering 배치 작업이 시작되었습니다.")

MYSQL_URL = f"jdbc:mysql://{MYSQL_HOST}:{MYSQL_PORT}/{MYSQL_DB}?useSSL=false&serverTimezone=Asia/Seoul&allowPublicKeyRetrieval=true"
HDFS_SNAPSHOT_PATH = f"hdfs://synapse-namenode:9000/synapse/raw/note/dt={datetime.now().strftime('%Y-%m-%d')}"
JDBC_PROPS = {"user": MYSQL_USER, "password": MYSQL_PW, "driver": "com.mysql.cj.jdbc.Driver"}
STAGING_TABLE = "cluster_result_staging" # 스프링이 생성할 임시 테이블 이름 (소문자 snake_case 권장)

spark = SparkSession.builder.appName("Synapse-KMeans-Batch").getOrCreate()
spark.sparkContext.setLogLevel("WARN")

try:
    # 1. MySQL 읽기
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

    # 3. KMeans 연산 준비
    def to_vector(embed_str):
        if not embed_str:
            return Vectors.dense([])
        arr = json.loads(embed_str)
        return Vectors.dense([float(x) for x in arr])

    vector_udf = udf(to_vector, VectorUDT())
    feature_df = df.withColumn("features", vector_udf(col("embed1")))

    # 4. KMeans 실행
    k = max(2, math.ceil(row_count / 100))
    print(f"⚙️ KMeans 클러스터링 시작 (K={k})")
    
    kmeans = KMeans(k=k, seed=42, featuresCol="features", predictionCol="cluster_idx")
    model = kmeans.fit(feature_df)
    result_df = model.transform(feature_df)

    # 5. 중심점(Centroid) 추출 및 매핑
    centers = model.clusterCenters()
    centers_json = [json.dumps(c.tolist()) for c in centers]
    
    # cluster_idx를 받아 해당하는 중심점 벡터(JSON 문자열)를 반환하는 UDF
    centers_broadcast = spark.sparkContext.broadcast(centers_json)
    def get_centroid(idx):
        return centers_broadcast.value[idx]
    
    centroid_udf = udf(get_centroid, StringType())
    
    # 6. 임시 테이블(Staging Table)용 DataFrame 구성
    # 스프링 엔티티의 컬럼명(note_id, cluster_idx, centroid_vector)과 정확히 일치시킵니다.
    staging_df = result_df.withColumn("centroid_vector", centroid_udf(col("cluster_idx"))) \
                          .select("note_id", "cluster_idx", "centroid_vector")
    
    # 7. MySQL 임시 테이블에 데이터 적재 (Append 모드)
    # 자동 생성 PK(id)는 제외하고 넣으면 MySQL이 알아서 번호를 매겨줍니다.
    print("💾 클러스터링 결과를 임시 테이블(Staging)에 저장합니다...")
    staging_df.write.jdbc(url=MYSQL_URL, table=STAGING_TABLE, mode="append", properties=JDBC_PROPS)
    print("✅ 임시 테이블 저장 완료!")

    # --- 🏁 완료 이벤트 발행 ---
    send_status("PUBLIC_CLUSTERING_DONE", f"Public Clustering 연산 및 Staging 저장 완료 (처리 데이터 수: {row_count}, K={k})")

except Exception as e:
    print(f"❌ 스파크 배치 작업 중 에러 발생: {e}")
    send_status("PUBLIC_CLUSTERING_DONE", f"에러 발생으로 비정상 종료: {str(e)[:100]}")
    exit(1)

finally:
    spark.stop()