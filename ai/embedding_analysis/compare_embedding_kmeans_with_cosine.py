# compare_embedding_kmeans_with_cosine.py

from __future__ import annotations

import time
import math
import warnings
from pathlib import Path
from typing import Dict, List, Tuple

import numpy as np
import pandas as pd

from sklearn.cluster import KMeans
from sklearn.preprocessing import LabelEncoder, normalize
from sklearn.metrics import (
    adjusted_rand_score,
    normalized_mutual_info_score,
    v_measure_score,
    homogeneity_score,
    completeness_score,
    silhouette_score,
)
from sklearn.decomposition import PCA
import matplotlib.pyplot as plt

warnings.filterwarnings("ignore")


# =========================
# 사용자 설정
# =========================
INPUT_CSV = Path(r"C:\Users\SSAFY\Desktop\S14P21A203\ai\data\outputs\datasets\clean_dataset.csv")
TEXT_COL = "summary"
LABEL_COL = "category"

EMBEDDING_MODELS = [
    "sentence-transformers/paraphrase-multilingual-MiniLM-L12-v2",
    "intfloat/multilingual-e5-base",
    "intfloat/multilingual-e5-large",
    "BAAI/bge-m3",
    "sentence-transformers/paraphrase-multilingual-mpnet-base-v2",
    "upskyy/bge-m3-korean",  # 한국어 특화 비교용
]

RANDOM_STATE = 42
N_INIT = 20
MAX_ITER = 300
L2_NORMALIZE = True

USE_SILHOUETTE_SAMPLE = False
SILHOUETTE_SAMPLE_SIZE = 2000
SILHOUETTE_RANDOM_STATE = 42

SAVE_CLUSTER_PLOTS = True
PLOT_METHOD = "umap"   # "umap" or "pca"
PLOT_MAX_POINTS = 3000

# 코사인 통계는 pair 수가 너무 많아질 수 있어서 샘플링
MAX_PAIRS_FOR_COSINE = 200000
COSINE_RANDOM_STATE = 42
SAVE_COSINE_HIST = True
HIST_BINS = 60

OUTPUT_DIR = Path("./embedding_kmeans_results_v2")
OUTPUT_DIR.mkdir(parents=True, exist_ok=True)


# =========================
# 데이터 로드
# =========================
def load_and_prepare_data(
    csv_path: Path,
    text_col: str,
    label_col: str,
) -> Tuple[pd.DataFrame, np.ndarray, np.ndarray, int]:
    if not csv_path.exists():
        raise FileNotFoundError(f"파일을 찾을 수 없습니다: {csv_path}")

    df = pd.read_csv(csv_path)

    required_cols = {text_col, label_col}
    missing_cols = required_cols - set(df.columns)
    if missing_cols:
        raise ValueError(f"필수 컬럼이 없습니다: {missing_cols}")

    df[text_col] = df[text_col].astype("string")
    df[label_col] = df[label_col].astype("string")

    mask_valid = (
        df[text_col].notna()
        & df[label_col].notna()
        & (df[text_col].str.strip() != "")
        & (df[label_col].str.strip() != "")
    )
    df = df.loc[mask_valid].copy().reset_index(drop=True)

    if len(df) == 0:
        raise ValueError("유효한 데이터가 없습니다.")

    texts = df[text_col].astype(str).tolist()
    labels = df[label_col].astype(str).tolist()

    le = LabelEncoder()
    y_true = le.fit_transform(labels)
    n_clusters = len(le.classes_)

    print(f"[INFO] 사용 데이터 수: {len(df)}")
    print(f"[INFO] category 개수 (=k): {n_clusters}")
    print(f"[INFO] category 목록: {list(le.classes_)}")

    return df, np.array(texts), y_true, n_clusters


# =========================
# 임베딩
# =========================
def maybe_add_instruction_prefix(model_name: str, texts: List[str]) -> List[str]:
    lower_name = model_name.lower()
    if "e5" in lower_name:
        return [f"text: {t}" for t in texts]
    return texts


def get_embeddings(
    model_name: str,
    texts: List[str],
    batch_size: int = 32,
) -> np.ndarray:
    from sentence_transformers import SentenceTransformer

    prepared_texts = maybe_add_instruction_prefix(model_name, texts)
    model = SentenceTransformer(model_name)

    emb = model.encode(
        prepared_texts,
        batch_size=batch_size,
        show_progress_bar=True,
        convert_to_numpy=True,
        normalize_embeddings=False,
    )
    return emb


# =========================
# KMeans
# =========================
def fit_kmeans(
    X: np.ndarray,
    n_clusters: int,
    random_state: int,
    n_init: int,
    max_iter: int,
) -> Tuple[KMeans, np.ndarray, float]:
    start = time.perf_counter()
    km = KMeans(
        n_clusters=n_clusters,
        random_state=random_state,
        n_init=n_init,
        max_iter=max_iter,
    )
    y_pred = km.fit_predict(X)
    elapsed = time.perf_counter() - start
    return km, y_pred, elapsed


def predict_kmeans(
    km: KMeans,
    X: np.ndarray,
) -> Tuple[np.ndarray, float]:
    start = time.perf_counter()
    y_pred = km.predict(X)
    elapsed = time.perf_counter() - start
    return y_pred, elapsed


# =========================
# 평가 지표
# =========================
def compute_clustering_metrics(
    X: np.ndarray,
    y_true: np.ndarray,
    y_pred: np.ndarray,
    use_silhouette_sample: bool = False,
    silhouette_sample_size: int = 2000,
    silhouette_random_state: int = 42,
) -> Dict[str, float]:
    metrics = {
        "ARI": adjusted_rand_score(y_true, y_pred),
        "NMI": normalized_mutual_info_score(y_true, y_pred),
        "V_measure": v_measure_score(y_true, y_pred),
        "Homogeneity": homogeneity_score(y_true, y_pred),
        "Completeness": completeness_score(y_true, y_pred),
    }

    n_unique_pred = len(np.unique(y_pred))
    if n_unique_pred < 2:
        metrics["Silhouette"] = np.nan
        return metrics

    try:
        if use_silhouette_sample and len(X) > silhouette_sample_size:
            rng = np.random.default_rng(silhouette_random_state)
            idx = rng.choice(len(X), size=silhouette_sample_size, replace=False)
            sil = silhouette_score(X[idx], y_pred[idx], metric="euclidean")
        else:
            sil = silhouette_score(X, y_pred, metric="euclidean")
        metrics["Silhouette"] = sil
    except Exception:
        metrics["Silhouette"] = np.nan

    return metrics


# =========================
# 시각화
# =========================
def reduce_to_2d(
    X: np.ndarray,
    method: str = "umap",
    random_state: int = 42,
) -> np.ndarray:
    method = method.lower()

    if method == "umap":
        try:
            import umap
            reducer = umap.UMAP(
                n_components=2,
                random_state=random_state,
                n_neighbors=15,
                min_dist=0.1,
                metric="euclidean",
            )
            return reducer.fit_transform(X)
        except ImportError:
            print("[WARN] umap-learn 미설치로 PCA 사용")
            method = "pca"

    if method == "pca":
        pca = PCA(n_components=2, random_state=random_state)
        return pca.fit_transform(X)

    raise ValueError(f"지원하지 않는 method: {method}")


def sample_for_plot(
    X: np.ndarray,
    y_true: np.ndarray,
    y_pred: np.ndarray,
    max_points: int = 3000,
    random_state: int = 42,
) -> Tuple[np.ndarray, np.ndarray, np.ndarray]:
    if len(X) <= max_points:
        return X, y_true, y_pred

    rng = np.random.default_rng(random_state)
    idx = rng.choice(len(X), size=max_points, replace=False)
    return X[idx], y_true[idx], y_pred[idx]


def save_scatter_plot(
    X_2d: np.ndarray,
    labels: np.ndarray,
    title: str,
    save_path: Path,
):
    plt.figure(figsize=(10, 8))
    sc = plt.scatter(X_2d[:, 0], X_2d[:, 1], c=labels, s=10, alpha=0.7)
    plt.title(title)
    plt.xlabel("Dim 1")
    plt.ylabel("Dim 2")
    plt.colorbar(sc)
    plt.tight_layout()
    plt.savefig(save_path, dpi=200)
    plt.close()


# =========================
# 코사인 유사도 통계
# =========================
def build_pair_samples(
    labels: np.ndarray,
    max_pairs: int,
    random_state: int,
) -> Tuple[np.ndarray, np.ndarray]:
    """
    같은 라벨 pair, 다른 라벨 pair를 샘플링해서 인덱스 쌍 반환
    """
    rng = np.random.default_rng(random_state)
    n = len(labels)

    label_to_indices: Dict[int, np.ndarray] = {}
    unique_labels = np.unique(labels)
    for lab in unique_labels:
        label_to_indices[int(lab)] = np.where(labels == lab)[0]

    same_i = []
    same_j = []

    # same-label pair sampling
    per_label_budget = max(1, max_pairs // max(len(unique_labels), 1))
    for lab in unique_labels:
        idxs = label_to_indices[int(lab)]
        if len(idxs) < 2:
            continue

        possible_pairs = len(idxs) * (len(idxs) - 1) // 2
        target = min(per_label_budget, possible_pairs)

        seen = set()
        trials = 0
        max_trials = target * 20 + 100

        while len(seen) < target and trials < max_trials:
            a, b = rng.choice(idxs, size=2, replace=False)
            i, j = (a, b) if a < b else (b, a)
            seen.add((int(i), int(j)))
            trials += 1

        for i, j in seen:
            same_i.append(i)
            same_j.append(j)

    same_i = np.array(same_i, dtype=np.int64)
    same_j = np.array(same_j, dtype=np.int64)

    # different-label pair sampling
    diff_i = []
    diff_j = []
    seen = set()
    trials = 0
    max_trials = max_pairs * 30 + 1000

    while len(seen) < max_pairs and trials < max_trials:
        i, j = rng.choice(n, size=2, replace=False)
        if labels[i] == labels[j]:
            trials += 1
            continue
        a, b = (i, j) if i < j else (j, i)
        seen.add((int(a), int(b)))
        trials += 1

    for i, j in seen:
        diff_i.append(i)
        diff_j.append(j)

    diff_i = np.array(diff_i, dtype=np.int64)
    diff_j = np.array(diff_j, dtype=np.int64)

    return (same_i, same_j), (diff_i, diff_j)


def cosine_from_pairs(
    X: np.ndarray,
    pair_i: np.ndarray,
    pair_j: np.ndarray,
) -> np.ndarray:
    """
    L2 normalize=True인 경우 dot product == cosine similarity
    normalize 안 된 경우에도 cosine으로 계산
    """
    A = X[pair_i]
    B = X[pair_j]

    # normalize 여부와 무관하게 안전하게 cosine 계산
    A_norm = np.linalg.norm(A, axis=1, keepdims=True)
    B_norm = np.linalg.norm(B, axis=1, keepdims=True)

    denom = (A_norm * B_norm).reshape(-1)
    dot = np.sum(A * B, axis=1)

    sims = np.divide(dot, denom, out=np.zeros_like(dot), where=denom > 0)
    return sims


def summarize_distribution(values: np.ndarray, prefix: str) -> Dict[str, float]:
    if len(values) == 0:
        return {
            f"{prefix}_count": 0,
            f"{prefix}_mean": np.nan,
            f"{prefix}_std": np.nan,
            f"{prefix}_q05": np.nan,
            f"{prefix}_q25": np.nan,
            f"{prefix}_q50": np.nan,
            f"{prefix}_q75": np.nan,
            f"{prefix}_q95": np.nan,
        }

    return {
        f"{prefix}_count": int(len(values)),
        f"{prefix}_mean": float(np.mean(values)),
        f"{prefix}_std": float(np.std(values)),
        f"{prefix}_q05": float(np.quantile(values, 0.05)),
        f"{prefix}_q25": float(np.quantile(values, 0.25)),
        f"{prefix}_q50": float(np.quantile(values, 0.50)),
        f"{prefix}_q75": float(np.quantile(values, 0.75)),
        f"{prefix}_q95": float(np.quantile(values, 0.95)),
    }


def compute_cosine_group_stats(
    X: np.ndarray,
    labels: np.ndarray,
    max_pairs: int,
    random_state: int,
) -> Tuple[Dict[str, float], np.ndarray, np.ndarray]:
    (same_i, same_j), (diff_i, diff_j) = build_pair_samples(
        labels=labels,
        max_pairs=max_pairs,
        random_state=random_state,
    )

    same_cos = cosine_from_pairs(X, same_i, same_j)
    diff_cos = cosine_from_pairs(X, diff_i, diff_j)

    stats = {}
    stats.update(summarize_distribution(same_cos, "same"))
    stats.update(summarize_distribution(diff_cos, "diff"))

    if len(same_cos) > 0 and len(diff_cos) > 0:
        stats["delta_mean"] = float(np.mean(same_cos) - np.mean(diff_cos))
        stats["overlap_proxy_q25_same_minus_q75_diff"] = float(
            np.quantile(same_cos, 0.25) - np.quantile(diff_cos, 0.75)
        )
    else:
        stats["delta_mean"] = np.nan
        stats["overlap_proxy_q25_same_minus_q75_diff"] = np.nan

    return stats, same_cos, diff_cos


def save_cosine_histogram(
    same_values: np.ndarray,
    diff_values: np.ndarray,
    title: str,
    save_path: Path,
    bins: int = 60,
):
    plt.figure(figsize=(10, 6))
    plt.hist(diff_values, bins=bins, alpha=0.6, density=True, label="different")
    plt.hist(same_values, bins=bins, alpha=0.6, density=True, label="same")
    plt.title(title)
    plt.xlabel("Cosine similarity")
    plt.ylabel("Density")
    plt.legend()
    plt.tight_layout()
    plt.savefig(save_path, dpi=200)
    plt.close()


# =========================
# 메인
# =========================
def main():
    df, texts, y_true, n_clusters = load_and_prepare_data(
        csv_path=INPUT_CSV,
        text_col=TEXT_COL,
        label_col=LABEL_COL,
    )

    all_results = []

    for model_name in EMBEDDING_MODELS:
        print("\n" + "=" * 100)
        print(f"[INFO] Embedding model: {model_name}")

        # 1) Embedding 생성
        emb_start = time.perf_counter()
        X = get_embeddings(model_name, texts.tolist(), batch_size=32)
        embedding_time_sec = time.perf_counter() - emb_start

        X = np.asarray(X)
        emb_dim = X.shape[1]

        if L2_NORMALIZE:
            X = normalize(X, norm="l2")

        n_samples = len(X)
        embedding_time_ms_per_sample = (embedding_time_sec / n_samples) * 1000.0

        # 2) KMeans 학습
        km, y_pred_fit, kmeans_fit_time_sec = fit_kmeans(
            X=X,
            n_clusters=n_clusters,
            random_state=RANDOM_STATE,
            n_init=N_INIT,
            max_iter=MAX_ITER,
        )
        kmeans_fit_time_ms_per_sample = (kmeans_fit_time_sec / n_samples) * 1000.0

        # 3) KMeans 예측(추론) 시간 별도 측정
        y_pred_infer, kmeans_predict_time_sec = predict_kmeans(km, X)
        kmeans_predict_time_ms_per_sample = (kmeans_predict_time_sec / n_samples) * 1000.0

        # fit_predict와 predict 결과가 일반적으로 같아야 하지만 안전하게 infer 결과 사용
        y_pred = y_pred_infer

        # 4) clustering metric
        metrics = compute_clustering_metrics(
            X=X,
            y_true=y_true,
            y_pred=y_pred,
            use_silhouette_sample=USE_SILHOUETTE_SAMPLE,
            silhouette_sample_size=SILHOUETTE_SAMPLE_SIZE,
            silhouette_random_state=SILHOUETTE_RANDOM_STATE,
        )

        # 5) cosine stats - cluster 기준
        cluster_cos_stats, same_cluster_cos, diff_cluster_cos = compute_cosine_group_stats(
            X=X,
            labels=y_pred,
            max_pairs=MAX_PAIRS_FOR_COSINE,
            random_state=COSINE_RANDOM_STATE,
        )

        # 6) cosine stats - category 기준
        category_cos_stats, same_category_cos, diff_category_cos = compute_cosine_group_stats(
            X=X,
            labels=y_true,
            max_pairs=MAX_PAIRS_FOR_COSINE,
            random_state=COSINE_RANDOM_STATE + 1,
        )

        # 7) 결과 행 구성
        result = {
            "embedding_model": model_name,
            "n_samples": n_samples,
            "embedding_dim": emb_dim,
            "n_clusters": n_clusters,
            "l2_normalize": L2_NORMALIZE,

            # 속도
            "embedding_time_sec_total": round(embedding_time_sec, 6),
            "embedding_time_ms_per_sample": round(embedding_time_ms_per_sample, 6),
            "kmeans_fit_time_sec_total": round(kmeans_fit_time_sec, 6),
            "kmeans_fit_time_ms_per_sample": round(kmeans_fit_time_ms_per_sample, 6),
            "kmeans_predict_time_sec_total": round(kmeans_predict_time_sec, 6),
            "kmeans_predict_time_ms_per_sample": round(kmeans_predict_time_ms_per_sample, 6),

            # KMeans 내부값
            "kmeans_inertia": float(km.inertia_),

            # 기본 metric
            **{k: round(v, 6) if pd.notna(v) else np.nan for k, v in metrics.items()},
        }

        # cluster cosine
        cluster_cos_stats_renamed = {
            f"cluster_{k}": (round(v, 6) if isinstance(v, float) and not math.isnan(v) else v)
            for k, v in cluster_cos_stats.items()
        }

        # category cosine
        category_cos_stats_renamed = {
            f"category_{k}": (round(v, 6) if isinstance(v, float) and not math.isnan(v) else v)
            for k, v in category_cos_stats.items()
        }

        result.update(cluster_cos_stats_renamed)
        result.update(category_cos_stats_renamed)
        all_results.append(result)

        print("[RESULT]")
        key_preview = [
            "ARI", "NMI", "V_measure", "Silhouette",
            "cluster_same_mean", "cluster_diff_mean", "cluster_delta_mean",
            "category_same_mean", "category_diff_mean", "category_delta_mean",
            "embedding_time_ms_per_sample",
            "kmeans_fit_time_ms_per_sample",
            "kmeans_predict_time_ms_per_sample",
        ]
        for k in key_preview:
            if k in result:
                print(f"  - {k}: {result[k]}")

        # 8) cluster assignment 저장
        pred_df = df.copy()
        pred_df["true_category_encoded"] = y_true
        pred_df["pred_cluster"] = y_pred
        pred_df.to_csv(
            OUTPUT_DIR / f"cluster_assignments__{model_name.replace('/', '__')}.csv",
            index=False,
            encoding="utf-8-sig",
        )

        # 9) 2D plot 저장
        if SAVE_CLUSTER_PLOTS:
            X_plot, y_true_plot, y_pred_plot = sample_for_plot(
                X=X,
                y_true=y_true,
                y_pred=y_pred,
                max_points=PLOT_MAX_POINTS,
                random_state=RANDOM_STATE,
            )
            X_2d = reduce_to_2d(X_plot, method=PLOT_METHOD, random_state=RANDOM_STATE)

            save_scatter_plot(
                X_2d=X_2d,
                labels=y_true_plot,
                title=f"True Category - {model_name}",
                save_path=OUTPUT_DIR / f"plot_true__{model_name.replace('/', '__')}.png",
            )
            save_scatter_plot(
                X_2d=X_2d,
                labels=y_pred_plot,
                title=f"KMeans Cluster - {model_name}",
                save_path=OUTPUT_DIR / f"plot_cluster__{model_name.replace('/', '__')}.png",
            )

        # 10) cosine histogram 저장
        if SAVE_COSINE_HIST:
            save_cosine_histogram(
                same_values=same_cluster_cos,
                diff_values=diff_cluster_cos,
                title=f"Cluster Cosine Distribution - {model_name}",
                save_path=OUTPUT_DIR / f"cosine_hist_cluster__{model_name.replace('/', '__')}.png",
                bins=HIST_BINS,
            )
            save_cosine_histogram(
                same_values=same_category_cos,
                diff_values=diff_category_cos,
                title=f"Category Cosine Distribution - {model_name}",
                save_path=OUTPUT_DIR / f"cosine_hist_category__{model_name.replace('/', '__')}.png",
                bins=HIST_BINS,
            )

    # 11) 최종 결과 저장
    results_df = pd.DataFrame(all_results)

    sort_cols = [c for c in [
        "ARI",
        "NMI",
        "V_measure",
        "category_delta_mean",
        "cluster_delta_mean",
        "Silhouette",
    ] if c in results_df.columns]

    if sort_cols:
        results_df = results_df.sort_values(by=sort_cols, ascending=False)

    results_path = OUTPUT_DIR / "embedding_kmeans_comparison_with_cosine.csv"
    results_df.to_csv(results_path, index=False, encoding="utf-8-sig")

    print("\n" + "=" * 100)
    print("[INFO] 최종 비교 결과 저장 완료")
    print(results_df.head())
    print(f"[INFO] saved -> {results_path}")


if __name__ == "__main__":
    main()