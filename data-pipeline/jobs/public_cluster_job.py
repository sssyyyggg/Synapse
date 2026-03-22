import os
import json
import math
from datetime import datetime
from pyspark.sql import SparkSession
from pyspark.sql.functions import col, lit, current_timestamp, monotonically_increasing_id, udf
from pyspark.sql.types import ArrayType, DoubleType, LongType, StructField, StructType
from pyspark.ml.feature import VectorAssembler
from pyspark.ml.linalg import Vectors, VectorUDT
from pyspark.ml.clustering import KMeans

# 1. 환경 변수 로드 (Docker 컨테이너 내부 환경 변수 사용)
MYSQL_HOST = os.getenv("MYSQL_HOST")
MYSQL_PORT = os.getenv("MYSQL_PORT", "3306")
MYSQL_USER = os.getenv("MYSQL_USER")
MYSQL_PW = os.getenv("MYSQL_PASSWORD")
MYSQL_DB = os.getenv("MYSQL_DATABASE")

if not all([MYSQL_HOST, MYSQL_USER, MYSQL_PW, MYSQL_DB]):
    print("❌ 에러: 필수 환경 변수(DB 접속 정보)가 설정되지 않았습니다.")
    exit(1)

MYSQL_URL = f"jdbc:mysql://{MYSQL_HOST}:{MYSQL_PORT}/{MYSQL_DB}?useSSL=false&serverTimezone=Asia/Seoul&allowPublicKeyRetrieval=true"
HDFS_SNAPSHOT_PATH = f"hdfs://synapse-namenode:9000/synapse/raw/note/dt={datetime.now().strftime('%Y-%m-%d')}"

JDBC_PROPS = {"user": MYSQL_USER, "password": MYSQL_PW, "driver": "com.mysql.cj.jdbc.Driver"}

# 2. Spark 세션
spark = SparkSession.builder.appName("Synapse-KMeans-Batch").getOrCreate()
spark.sparkContext.setLogLevel("WARN")

# 3. MySQL -> Spark (공개 노트 읽기)
source_query = "(SELECT n.note_id, n.user_id, ne.embed1 FROM Note n JOIN Note_Embedding ne ON n.note_id = ne.note_id WHERE n.visibility = 'PUBLIC' AND n.deleted_at IS NULL) AS src"
df = spark.read.jdbc(url=MYSQL_URL, table=source_query, properties=JDBC_PROPS)

if df.count() == 0:
    spark.stop()
    exit(0)

# 4. HDFS 저장 (Parquet 스냅샷)
df.write.mode("overwrite").parquet(HDFS_SNAPSHOT_PATH)

# 5. KMeans 연산 준비
def to_vector(embed_str):
    arr = json.loads(embed_str)
    return Vectors.dense([float(x) for x in arr])

vector_udf = udf(to_vector, VectorUDT())
feature_df = df.withColumn("features", vector_udf(col("embed1")))

# 6. KMeans 실행
k = max(2, math.ceil(df.count() / 100))
kmeans = KMeans(k=k, seed=42, featuresCol="features", predictionCol="cluster_idx")
model = kmeans.fit(feature_df)
result_df = model.transform(feature_df)

# 7. 결과 저장 (Clustering_Session 등)
# (이 부분은 사용자님의 DB 스키마 정책에 따라 result_df를 JDBC write 모드로 저장하시면 됩니다.)
print(f"✅ Clustering Complete. K={k}")

spark.stop()