import os
import json
import math
from datetime import datetime
from pyspark.sql import SparkSession
from pyspark.sql.functions import col, lit, udf
from pyspark.ml.linalg import Vectors, VectorUDT
from pyspark.ml.clustering import KMeans
from kafka import KafkaProducer # 👈 추가

# =========================
# 1. 환경 및 카프카 설정
# =========================
MYSQL_HOST = os.getenv("MYSQL_HOST")
MYSQL_PORT = os.getenv("MYSQL_PORT", "3306")
MYSQL_USER = os.getenv("MYSQL_USER")
MYSQL_PW = os.getenv("MYSQL_PASSWORD")
MYSQL_DB = os.getenv("MYSQL_DATABASE")

# 카프카 설정
KAFKA_SERVER = "synapse-kafka:29092"
TOPIC_NAME = "synapse-public-clustering-topic"

producer = KafkaProducer(
    bootstrap_servers=[KAFKA_SERVER],
    value_serializer=lambda v: json.dumps(v).encode('utf-8')
)

def send_status(status):
    message = {
        "eventType": status, # "START" or "DONE"
        "timestamp": datetime.now().isoformat(),
        "description": f"Public clustering process {status}"
    }
    producer.send(TOPIC_NAME, message)
    producer.flush()
    print(f"📡 Kafka Event Sent: {status}")

# --- 시작 이벤트 발행 ---
send_status("START")

# =========================
# 2. 메인 배치 로직
# =========================
MYSQL_URL = f"jdbc:mysql://{MYSQL_HOST}:{MYSQL_PORT}/{MYSQL_DB}?useSSL=false&serverTimezone=Asia/Seoul&allowPublicKeyRetrieval=true"
HDFS_SNAPSHOT_PATH = f"hdfs://synapse-namenode:9000/synapse/raw/note/dt={datetime.now().strftime('%Y-%m-%d')}"
JDBC_PROPS = {"user": MYSQL_USER, "password": MYSQL_PW, "driver": "com.mysql.cj.jdbc.Driver"}

spark = SparkSession.builder.appName("Synapse-KMeans-Batch").getOrCreate()
spark.sparkContext.setLogLevel("WARN")

# MySQL 읽기
source_query = "(SELECT n.note_id, n.user_id, ne.embed1 FROM note n JOIN note_embedding ne ON n.note_id = ne.note_id WHERE n.visibility = 'PUBLIC' AND n.deleted_at IS NULL) AS src"
df = spark.read.jdbc(url=MYSQL_URL, table=source_query, properties=JDBC_PROPS)

if df.count() == 0:
    print("데이터가 없습니다. 종료합니다.")
    send_status("DONE")
    spark.stop()
    exit(0)

# HDFS 저장
df.write.mode("overwrite").parquet(HDFS_SNAPSHOT_PATH)

# KMeans 연산
def to_vector(embed_str):
    arr = json.loads(embed_str)
    return Vectors.dense([float(x) for x in arr])

vector_udf = udf(to_vector, VectorUDT())
feature_df = df.withColumn("features", vector_udf(col("embed1")))

k = max(2, math.ceil(df.count() / 100))
kmeans = KMeans(k=k, seed=42, featuresCol="features", predictionCol="cluster_idx")
model = kmeans.fit(feature_df)
result_df = model.transform(feature_df)

# 결과 로그 및 종료
print(f"✅ Clustering Complete. K={k}")

# --- 완료 이벤트 발행 ---
send_status("DONE")

spark.stop()