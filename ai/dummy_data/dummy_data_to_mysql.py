# -*- coding: utf-8 -*-
"""
dummy_data_to_mysql_config.py

실행 전 스크립트 상단 CONFIG만 수정해서 사용.
CLI 입력 없음.

필요 패키지:
pip install pandas numpy pymysql sentence-transformers vllm
"""

from __future__ import annotations

import json
import math
import random
import hashlib
from dataclasses import dataclass
from datetime import datetime
from pathlib import Path
from typing import List, Tuple, Dict, Optional

import numpy as np
import pandas as pd
import pymysql
from sentence_transformers import SentenceTransformer
from vllm import LLM, SamplingParams

from tqdm import tqdm

try:
    from vllm.lora.request import LoRARequest
except Exception:
    LoRARequest = None


# =========================================================
# CONFIG: 여기만 수정
# =========================================================
CONFIG = {
    # 파일
    "csv_filename": "sampling_dataset_splited.csv",
    "stats_json_filename": "sampling_dataset_splited_stats.json",

    # CSV에서 사용할 from / category
    # 예: ["에세이", "뉴스", "매거진"]
    "selected_froms": ["뉴스", "매거진", "방송대본", "블로그", "에세이", "커뮤니티"],
    # 예: ["과학", "사건사고", "증권", "스포츠"]
    "selected_categories": ["IT과학", "사건사고", "증권", "스포츠", "역사", "금융"],

    # 비율 로직
    # 첫 번째 유효 쌍 비율. 이후는 남은 비율의 절반씩, 마지막은 잔여분
    "first_pair_ratio": 40.0,

    # 더미 유저/노트 생성량
    "num_users": 30,
    "notes_per_user": 10,

    # 전체 노트 중 PUBLIC 비율 (%)
    "public_ratio": 60.0,

    # MySQL 접속 정보
    "mysql": {
        "host": "127.0.0.1",
        "port": 23306,
        "user": "user",
        "password": "sns1234",
        "database": "synapse_db",
        "charset": "utf8mb4",
    },
    # 테이블명
    "tables": {
        "user": "user",
        "note": "note",
        "note_embedding": "note_embedding",
    },

    # 모델
    "summary_model": {
        "base_model": "Qwen/Qwen2.5-0.5B-Instruct",
        "lora_adapter": "aetin/qwen25-05b-kd-summarization-adapter",
        "max_model_len": 3072,
        "max_tokens": 160,
        "batch_size": 4,
    },
    "embedding_model": {
        "model_name": "sentence-transformers/paraphrase-multilingual-MiniLM-L12-v2",
        "batch_size": 4,
    },

    # 기타
    "max_content_chars": 3000,
    "random_seed": 42,

    # 샘플링 시 데이터 부족하면 복원추출 허용
    "sample_with_replacement": True,

    # 실제 INSERT 실행 여부
    # False면 생성만 하고 insert 안 함
    "do_insert": True,
}


# =========================================================
# 데이터 클래스
# =========================================================
@dataclass
class MySQLConfig:
    host: str
    port: int
    user: str
    password: str
    database: str
    charset: str = "utf8mb4"


# =========================================================
# 유틸
# =========================================================
random.seed(CONFIG["random_seed"])
np.random.seed(CONFIG["random_seed"])


def now_str() -> str:
    return datetime.now().strftime("%Y-%m-%d %H:%M:%S")


def normalize_text(x) -> str:
    if pd.isna(x):
        return ""
    return str(x).strip()


def safe_json_dump(obj, path: Path):
    with open(path, "w", encoding="utf-8") as f:
        json.dump(obj, f, ensure_ascii=False, indent=2)


def hash_password(user_id: int) -> str:
    raw = f"dummy_password_for_user_{user_id}_{CONFIG['random_seed']}"
    return "$2a$10$rvqFJQlKrDqnAcPyfubrt.Q4LeKwmW.vJKkNA9MyTYfJRojP9fFEW" #hashlib.sha256(raw.encode("utf-8")).hexdigest()


def generate_email(user_id: int) -> str:
    domains = ["example.com", "dummy.dev", "synapse.ai", "test.net"]
    return f"user{user_id}_{random.randint(1000,9999)}@{random.choice(domains)}"


def generate_nickname(user_id: int) -> str:
    prefixes = ["alpha", "beta", "gamma", "delta", "neo", "nova", "luna", "atlas"]
    return f"{random.choice(prefixes)}_{user_id}_{random.randint(100,999)}"


def trim_content(content: str, max_chars: int) -> str:
    content = normalize_text(content)
    return content[:max_chars]


def build_summary_prompt(title: str, content: str) -> str:
    title = normalize_text(title)
    content = trim_content(content, CONFIG["max_content_chars"])
    return f"""다음 제목과 본문을 바탕으로 핵심 내용을 2~6문장으로 요약하라.
        중요한 인물, 기관, 수치, 일정, 결과가 있으면 유지하라.
        불필요한 수식어는 줄이고, 기사체 복사,붙여넣기처럼 쓰지 말고 자연스럽게 정리하라.
        메타정보는 입력하지 않고 요약문만 출력한다. ex) 다음은 요약된 문장입니다~, [요약], summary: 등

        [제목]
        {title}

        [본문]
        {content}
        """


# =========================================================
# CSV 로드 / 통계
# =========================================================
def load_csv(csv_path: Path) -> pd.DataFrame:
    if not csv_path.exists():
        raise FileNotFoundError(f"CSV 파일을 찾을 수 없습니다: {csv_path}")

    df = pd.read_csv(csv_path)
    required_cols = {"from", "category", "title", "content", "dataset"}
    missing = required_cols - set(df.columns)
    if missing:
        raise ValueError(f"CSV 필수 컬럼 누락: {missing}")

    for col in ["from", "category", "title", "content", "dataset"]:
        df[col] = df[col].map(normalize_text)

    return df


def save_dataset_stats(df: pd.DataFrame, output_path: Path):
    pair_stats = (
        df.groupby(["from", "category"])
        .size()
        .reset_index(name="count")
        .sort_values(["from", "category"])
    )

    stats = {
        "row_count": int(len(df)),
        "column_unique_values": {
            col: sorted(df[col].dropna().astype(str).unique().tolist())
            for col in df.columns
        },
        "from_category_pair_stats": pair_stats.to_dict(orient="records"),
    }
    # safe_json_dump(stats, output_path)
    print(f"[INFO] 통계 JSON 저장 완료: {output_path}")


# =========================================================
# 선택 쌍 / 비율
# =========================================================
def get_valid_pairs(df: pd.DataFrame, selected_froms: List[str], selected_categories: List[str]) -> List[Tuple[str, str]]:
    existing_pairs = set(zip(df["from"], df["category"]))
    valid_pairs = []
    for f in selected_froms:
        for c in selected_categories:
            if (f, c) in existing_pairs:
                valid_pairs.append((f, c))
    return valid_pairs


def build_pair_ratios(n_pairs: int, first_ratio: float) -> List[float]:
    if n_pairs <= 0:
        return []
    if n_pairs == 1:
        return [100.0]

    ratios = []
    remaining = 100.0

    for i in range(n_pairs):
        if i == 0:
            ratio = min(first_ratio, remaining)
            ratios.append(ratio)
            remaining -= ratio
        elif i == n_pairs - 1:
            ratios.append(remaining)
        else:
            ratio = remaining / 2.0
            ratios.append(ratio)
            remaining -= ratio

    ratios[-1] += (100.0 - sum(ratios))
    return ratios


def allocate_counts_by_ratios(total_count: int, ratios: List[float]) -> List[int]:
    raw = [total_count * (r / 100.0) for r in ratios]
    floors = [math.floor(x) for x in raw]
    remainder = total_count - sum(floors)

    order = sorted(
        range(len(raw)),
        key=lambda i: (raw[i] - floors[i]),
        reverse=True
    )

    counts = floors[:]
    for i in order[:remainder]:
        counts[i] += 1
    return counts


# =========================================================
# MySQL
# =========================================================
def get_connection(cfg: MySQLConfig):
    return pymysql.connect(
        host=cfg.host,
        port=cfg.port,
        user=cfg.user,
        password=cfg.password,
        database=cfg.database,
        charset=cfg.charset,
        autocommit=False,
        cursorclass=pymysql.cursors.DictCursor,
    )


def get_next_id(conn, table_name: str, id_col: str) -> int:
    sql = f"SELECT COALESCE(MAX({id_col}), 0) AS max_id FROM `{table_name}`"
    with conn.cursor() as cur:
        cur.execute(sql)
        row = cur.fetchone()
    return int(row["max_id"]) + 1


# =========================================================
# User 생성
# =========================================================
def build_user_rows(start_user_id: int, num_users: int) -> List[Dict]:
    created_at = now_str()
    rows = []

    for i in range(num_users):
        user_id = start_user_id + i
        rows.append({
            "user_id": user_id,
            "email": generate_email(user_id),
            "nickname": generate_nickname(user_id),
            "password": hash_password(user_id),
            "profile_image": None,
            "social_type": None,
            "social_user_id": None,
            "created_at": created_at,
            "updated_at": None,
            "deleted_at": None,
        })
    return rows


# =========================================================
# note source sampling
# =========================================================
def sample_note_source_rows(
    df: pd.DataFrame,
    valid_pairs: List[Tuple[str, str]],
    counts: List[int],
    with_replacement: bool = True,
) -> pd.DataFrame:
    sampled_frames = []

    for (f, c), n in zip(valid_pairs, counts):
        if n <= 0:
            continue

        sub = df[(df["from"] == f) & (df["category"] == c)].copy()
        if len(sub) == 0:
            continue

        replace = with_replacement or (len(sub) < n)
        sampled = sub.sample(
            n=n,
            replace=replace,
            random_state=random.randint(1, 100000)
        )
        sampled["sample_from"] = f
        sampled["sample_category"] = c
        sampled_frames.append(sampled)

    if not sampled_frames:
        raise ValueError("샘플링된 데이터가 없습니다.")

    result = pd.concat(sampled_frames, axis=0).reset_index(drop=True)
    result = result.sample(frac=1.0, random_state=CONFIG["random_seed"]).reset_index(drop=True)
    return result


# =========================================================
# summary / embedding
# =========================================================
def init_vllm_llm() -> tuple[LLM, SamplingParams]:
    model_cfg = CONFIG["summary_model"]
    llm = LLM(
        model=model_cfg["base_model"],
        enable_lora=True,
        max_model_len=model_cfg["max_model_len"],
        trust_remote_code=True,
        gpu_memory_utilization=0.84,
        tensor_parallel_size=1,
        enforce_eager=True,
        max_loras=1,
        dtype="bfloat16",
        quantization="bitsandbytes",
    )
    sampling_params = SamplingParams(
        temperature=0.0,
        top_p=1.0,
        max_tokens=model_cfg["max_tokens"],
    )
    return llm, sampling_params


def summarize_texts_vllm(text_rows: List[Tuple[str, str]]) -> List[str]:
    llm, sampling_params = init_vllm_llm()
    batch_size = CONFIG["summary_model"]["batch_size"]
    lora_adapter = CONFIG["summary_model"]["lora_adapter"]

    prompts = [build_summary_prompt(title, content) for title, content in text_rows]
    summaries = []

    lora_request = None
    if LoRARequest is not None:
        lora_request = LoRARequest("summ_adapter", 1, lora_adapter)

    print(f"[INFO] summary 생성 시작: {len(prompts)}건")
    for i in range(0, len(prompts), batch_size):
        batch_prompts = prompts[i:i + batch_size]
        outputs = llm.generate(
            batch_prompts,
            sampling_params,
            lora_request=lora_request,
        )
        for out in outputs:
            text = out.outputs[0].text.strip() if out.outputs else ""
            summaries.append(text)
        print(f"[INFO] summary batch 완료: {i} ~ {min(i + batch_size, len(prompts))}")

    return summaries


def encode_texts(texts: List[str]) -> List[List[float]]:
    model_cfg = CONFIG["embedding_model"]
    model = SentenceTransformer(model_cfg["model_name"])
    batch_size = model_cfg["batch_size"]

    embeddings = []
    print(f"[INFO] embedding 생성 시작: {len(texts)}건")
    for i in range(0, len(texts), batch_size):
        batch = texts[i:i + batch_size]
        vecs = model.encode(
            batch,
            batch_size=batch_size,
            show_progress_bar=False,
            convert_to_numpy=True,
            normalize_embeddings=False,
        )
        embeddings.extend(vecs.tolist())
        print(f"[INFO] embedding batch 완료: {i} ~ {min(i + batch_size, len(texts))}")

    return embeddings


# =========================================================
# Note / note_embedding 생성
# =========================================================

def build_note_and_embedding_rows(
    sampled_df: pd.DataFrame,
    user_rows: List[Dict],
    start_note_id: int,
    notes_per_user: int,
    public_ratio: float,
) -> tuple[List[Dict], List[Dict]]:
    total_notes = len(sampled_df)
    expected_total = len(user_rows) * notes_per_user
    if total_notes != expected_total:
        raise ValueError(f"샘플링 note 수({total_notes}) != 기대 note 수({expected_total})")

    sampled_df = sampled_df.copy()
    sampled_df["note_id"] = list(range(start_note_id, start_note_id + total_notes))

    assigned_user_ids = []
    for user in user_rows:
        assigned_user_ids.extend([user["user_id"]] * notes_per_user)

    random.shuffle(assigned_user_ids)
    sampled_df["user_id"] = assigned_user_ids

    n_public = round(total_notes * (public_ratio / 100.0))
    visibilities = ["PUBLIC"] * n_public + ["PRIVATE"] * (total_notes - n_public)
    random.shuffle(visibilities)
    sampled_df["visibility"] = visibilities

    text_rows = list(zip(sampled_df["title"].tolist(), sampled_df["content"].tolist()))
    summaries = summarize_texts_vllm(text_rows)

    embed_inputs = summaries
    embed1_list = encode_texts(embed_inputs)

    created_at = now_str()
    note_rows = []
    embedding_rows = []

    for idx, row in tqdm(sampled_df.iterrows(), total=len(sampled_df), desc="build note rows"):
        note_id = int(row["note_id"])

        note_rows.append({
            "note_id": note_id,
            "user_id": int(row["user_id"]),
            "category_id": None,
            "title": row["title"],
            "content": row["content"],
            "visibility": row["visibility"],
            "created_by": int(row["user_id"]),
            "updated_at": created_at,
            "created_at": created_at,
            "deleted_at": None,
            "is_core": None,
            "from_expand": None,
        })

        embedding_rows.append({
            "note_id": note_id,
            "summary": summaries[idx],
            "embed1": json.dumps(embed1_list[idx], ensure_ascii=False),
            "embed2": None,
            "embed3": None,
        })

    return note_rows, embedding_rows

def build_single_user_note_and_embedding_rows(
    user_row: Dict,
    user_sampled_df: pd.DataFrame,
    start_note_id: int,
    public_ratio: float,
) -> tuple[List[Dict], List[Dict]]:
    """
    유저 1명에 대한 note / note_embedding row 생성
    """
    user_sampled_df = user_sampled_df.copy().reset_index(drop=True)
    note_count = len(user_sampled_df)

    user_sampled_df["note_id"] = list(range(start_note_id, start_note_id + note_count))
    user_sampled_df["user_id"] = user_row["user_id"]

    n_public = round(note_count * (public_ratio / 100.0))
    visibilities = ["PUBLIC"] * n_public + ["PRIVATE"] * (note_count - n_public)
    random.shuffle(visibilities)
    user_sampled_df["visibility"] = visibilities

    text_rows = list(zip(user_sampled_df["title"].tolist(), user_sampled_df["content"].tolist()))
    summaries = summarize_texts_vllm(text_rows)

    embed_inputs = summaries
    embed1_list = encode_texts(embed_inputs)

    created_at = now_str()
    note_rows = []
    embedding_rows = []

    for idx, row in tqdm(
        user_sampled_df.iterrows(),
        total=len(user_sampled_df),
        desc=f"user_id={user_row['user_id']} build"
    ):
        note_id = int(row["note_id"])

        note_rows.append({
            "note_id": note_id,
            "user_id": int(row["user_id"]),
            "category_id": None,
            "title": row["title"],
            "content": row["content"],
            "visibility": row["visibility"],
            "created_by": int(row["user_id"]),
            "updated_at": created_at,
            "created_at": created_at,
            "deleted_at": None,
            "is_core": None,
            "from_expand": None,
        })

        embedding_rows.append({
            "note_id": note_id,
            "summary": summaries[idx],
            "embed1": json.dumps(embed1_list[idx], ensure_ascii=False),
            "embed2": None,
            "embed3": None,
        })

    return note_rows, embedding_rows


# =========================================================
# INSERT
# =========================================================
def insert_users(conn, rows: List[Dict]):
    table = CONFIG["tables"]["user"]
    sql = f"""
    INSERT INTO `{table}`
    (`user_id`, `email`, `nickname`, `password`, `profile_image`, `social_type`,
     `social_user_id`, `created_at`, `updated_at`, `deleted_at`)
    VALUES
    (%(user_id)s, %(email)s, %(nickname)s, %(password)s, %(profile_image)s, %(social_type)s,
     %(social_user_id)s, %(created_at)s, %(updated_at)s, %(deleted_at)s)
    """
    with conn.cursor() as cur:
        cur.executemany(sql, rows)


def insert_notes(conn, rows: List[Dict]):
    table = CONFIG["tables"]["note"]
    sql = f"""
    INSERT INTO `{table}`
    (`note_id`, `user_id`, `category_id`, `title`, `content`, `visibility`,
     `created_by`, `updated_at`, `created_at`, `deleted_at`, `is_core`, `from_expand`)
    VALUES
    (%(note_id)s, %(user_id)s, %(category_id)s, %(title)s, %(content)s, %(visibility)s,
     %(created_by)s, %(updated_at)s, %(created_at)s, %(deleted_at)s, %(is_core)s, %(from_expand)s)
    """
    with conn.cursor() as cur:
        cur.executemany(sql, rows)


def insert_note_embeddings(conn, rows: List[Dict]):
    table = CONFIG["tables"]["note_embedding"]
    sql = f"""
    INSERT INTO `{table}`
    (`note_id`, `summary`, `embed1`, `embed2`, `embed3`)
    VALUES
    (%(note_id)s, %(summary)s, %(embed1)s, %(embed2)s, %(embed3)s)
    """
    with conn.cursor() as cur:
        cur.executemany(sql, rows)


# =========================================================
# main
# =========================================================
def main():
    base_dir = Path.cwd().parent
    csv_path = base_dir / "data" / "csv" / CONFIG["csv_filename"]
    stats_path = base_dir / "data" / "csv" / CONFIG["stats_json_filename"]

    print("[STEP 1] CSV 로드")
    df = load_csv(csv_path)

    print("[STEP 2] 통계 JSON 저장")
    save_dataset_stats(df, stats_path)

    selected_froms = CONFIG["selected_froms"]
    selected_categories = CONFIG["selected_categories"]

    if not selected_froms:
        raise ValueError("CONFIG['selected_froms']가 비어 있습니다.")
    if not selected_categories:
        raise ValueError("CONFIG['selected_categories']가 비어 있습니다.")

    valid_pairs = get_valid_pairs(df, selected_froms, selected_categories)
    if not valid_pairs:
        raise ValueError("선택한 from/category 조합 중 실제로 존재하는 쌍이 없습니다.")

    print("[INFO] 유효한 from-category 쌍:")
    for i, pair in enumerate(valid_pairs, start=1):
        print(f"  {i}. {pair[0]} / {pair[1]}")

    num_users = CONFIG["num_users"]
    notes_per_user = CONFIG["notes_per_user"]
    total_notes = num_users * notes_per_user

    ratios = build_pair_ratios(
        n_pairs=len(valid_pairs),
        first_ratio=CONFIG["first_pair_ratio"],
    )
    counts = allocate_counts_by_ratios(total_notes, ratios)

    print("[INFO] from-category 쌍별 비율 및 건수:")
    for pair, ratio, count in zip(valid_pairs, ratios, counts):
        print(f"  {pair[0]} / {pair[1]} -> {ratio:.2f}% ({count}건)")

    sampled_df = sample_note_source_rows(
        df=df,
        valid_pairs=valid_pairs,
        counts=counts,
        with_replacement=CONFIG["sample_with_replacement"],
    ).reset_index(drop=True)

    mysql_cfg = MySQLConfig(**CONFIG["mysql"])
    conn = get_connection(mysql_cfg)

    try:
        start_user_id = get_next_id(conn, CONFIG["tables"]["user"], "user_id")
        start_note_id = get_next_id(conn, CONFIG["tables"]["note"], "note_id")

        user_rows = build_user_rows(start_user_id, num_users)

        note_rows, embedding_rows = build_note_and_embedding_rows(
            sampled_df=sampled_df,
            user_rows=user_rows,
            start_note_id=start_note_id,
            notes_per_user=notes_per_user,
            public_ratio=CONFIG["public_ratio"],
        )

        print("[INFO] 생성 완료")
        print(f"  User rows: {len(user_rows)}")
        print(f"  Note rows: {len(note_rows)}")
        print(f"  note_embedding rows: {len(embedding_rows)}")

        if not CONFIG["do_insert"]:
            print("[INFO] do_insert=False 이므로 DB insert는 수행하지 않습니다.")
            return

        insert_users(conn, user_rows)
        conn.commit()
        print("[INFO] user insert 완료")

        insert_notes(conn, note_rows)
        conn.commit()
        print("[INFO] note insert 완료")

        insert_note_embeddings(conn, embedding_rows)
        conn.commit()
        print("[INFO] note_embedding insert 완료")

        print("[DONE] 전체 MySQL insert 완료")

    except Exception as e:
        print(f"[ERROR] 작업 실패: {e}")
        try:
            conn.ping(reconnect=False)
            conn.rollback()
        except Exception:
            print("[WARN] rollback 불가: 연결이 이미 종료됨")
        raise
    finally:
        conn.close()


if __name__ == "__main__":
    main()