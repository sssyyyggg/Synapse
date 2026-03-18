# analyze_embedding_results.py

from __future__ import annotations

from pathlib import Path
import numpy as np
import pandas as pd
import matplotlib.pyplot as plt


# =========================
# 사용자 설정
# =========================
INPUT_CSV = Path("./embedding_kmeans_results_v2/embedding_kmeans_comparison_with_cosine.csv")
OUTPUT_DIR = Path("./embedding_kmeans_results_v2/analysis")
OUTPUT_DIR.mkdir(parents=True, exist_ok=True)

# 높을수록 좋은 지표
HIGHER_IS_BETTER = [
    "ARI",
    "NMI",
    "V_measure",
    "Homogeneity",
    "Completeness",
    "Silhouette",
    "category_delta_mean",
    "cluster_delta_mean",
    "category_same_mean",
    "cluster_same_mean",
]

# 낮을수록 좋은 지표
LOWER_IS_BETTER = [
    "embedding_time_ms_per_sample",
    "kmeans_fit_time_ms_per_sample",
    "kmeans_predict_time_ms_per_sample",
]

# 종합 점수 계산 시 사용할 지표와 가중치
# 필요하면 수정
SCORE_WEIGHTS = {
    "ARI": 0.30,
    "NMI": 0.20,
    "V_measure": 0.15,
    "category_delta_mean": 0.20,
    "cluster_delta_mean": 0.10,
    "Silhouette": 0.05,
}

# 속도 페널티를 종합점수에 반영할지 여부
USE_SPEED_PENALTY = True
SPEED_PENALTY_WEIGHTS = {
    "embedding_time_ms_per_sample": 0.70,
    "kmeans_fit_time_ms_per_sample": 0.20,
    "kmeans_predict_time_ms_per_sample": 0.10,
}
SPEED_PENALTY_SCALE = 0.15  # 최종 종합점수에서 차감할 비율


# =========================
# 유틸
# =========================
def shorten_model_name(name: str) -> str:
    if "/" in name:
        return name.split("/")[-1]
    return name


def minmax_scale(series: pd.Series, higher_is_better: bool = True) -> pd.Series:
    s = series.astype(float)
    s_min = s.min()
    s_max = s.max()

    if np.isclose(s_min, s_max):
        return pd.Series(np.ones(len(s)) * 0.5, index=s.index)

    scaled = (s - s_min) / (s_max - s_min)
    if not higher_is_better:
        scaled = 1.0 - scaled
    return scaled


def save_bar_plot(
    df: pd.DataFrame,
    x_col: str,
    y_col: str,
    title: str,
    save_path: Path,
    ylabel: str | None = None,
    rotate_xticks: bool = True,
):
    plot_df = df.copy()
    x = plot_df[x_col].astype(str).tolist()
    y = plot_df[y_col].astype(float).tolist()

    plt.figure(figsize=(10, 6))
    bars = plt.bar(x, y)

    for bar, val in zip(bars, y):
        plt.text(
            bar.get_x() + bar.get_width() / 2,
            bar.get_height(),
            f"{val:.4f}",
            ha="center",
            va="bottom",
            fontsize=9,
        )

    plt.title(title)
    plt.xlabel(x_col)
    plt.ylabel(ylabel if ylabel else y_col)
    if rotate_xticks:
        plt.xticks(rotation=20, ha="right")
    plt.tight_layout()
    plt.savefig(save_path, dpi=200)
    plt.close()


def save_grouped_metric_bar_plot(
    df: pd.DataFrame,
    model_col: str,
    metric_cols: list[str],
    title: str,
    save_path: Path,
):
    plot_df = df.copy()
    x_labels = plot_df[model_col].astype(str).tolist()
    x = np.arange(len(x_labels))
    width = 0.8 / len(metric_cols)

    plt.figure(figsize=(12, 6))

    for i, metric in enumerate(metric_cols):
        vals = plot_df[metric].astype(float).values
        plt.bar(x + i * width, vals, width=width, label=metric)

    plt.xticks(x + width * (len(metric_cols) - 1) / 2, x_labels, rotation=20, ha="right")
    plt.title(title)
    plt.xlabel(model_col)
    plt.ylabel("score")
    plt.legend()
    plt.tight_layout()
    plt.savefig(save_path, dpi=200)
    plt.close()


def save_heatmap(df: pd.DataFrame, cols: list[str], title: str, save_path: Path):
    corr = df[cols].astype(float).corr()

    plt.figure(figsize=(10, 8))
    im = plt.imshow(corr, aspect="auto")
    plt.colorbar(im)
    plt.xticks(range(len(cols)), cols, rotation=45, ha="right")
    plt.yticks(range(len(cols)), cols)

    for i in range(len(cols)):
        for j in range(len(cols)):
            plt.text(j, i, f"{corr.iloc[i, j]:.2f}", ha="center", va="center", fontsize=8)

    plt.title(title)
    plt.tight_layout()
    plt.savefig(save_path, dpi=200)
    plt.close()


# =========================
# 종합 점수
# =========================
def add_composite_scores(df: pd.DataFrame) -> pd.DataFrame:
    out = df.copy()

    # 품질 점수
    quality_score = pd.Series(np.zeros(len(out)), index=out.index, dtype=float)
    for metric, weight in SCORE_WEIGHTS.items():
        if metric not in out.columns:
            continue
        quality_score += minmax_scale(out[metric], higher_is_better=True) * weight

    out["quality_score"] = quality_score

    # 속도 페널티
    if USE_SPEED_PENALTY:
        speed_penalty = pd.Series(np.zeros(len(out)), index=out.index, dtype=float)
        for metric, weight in SPEED_PENALTY_WEIGHTS.items():
            if metric not in out.columns:
                continue
            # 느릴수록 불리하므로 lower_is_better=False 아님
            # "낮을수록 좋음" -> scale에서 higher_is_better=False
            speed_penalty += minmax_scale(out[metric], higher_is_better=False) * weight

        out["speed_score"] = speed_penalty
        out["composite_score"] = out["quality_score"] * (1.0 - SPEED_PENALTY_SCALE) + out["speed_score"] * SPEED_PENALTY_SCALE
    else:
        out["speed_score"] = np.nan
        out["composite_score"] = out["quality_score"]

    return out


# =========================
# 메인
# =========================
def main():
    if not INPUT_CSV.exists():
        raise FileNotFoundError(f"결과 CSV를 찾을 수 없습니다: {INPUT_CSV}")

    df = pd.read_csv(INPUT_CSV)
    if "embedding_model" not in df.columns:
        raise ValueError("embedding_model 컬럼이 없습니다.")

    df["model_short"] = df["embedding_model"].apply(shorten_model_name)

    # 종합 점수 추가
    df = add_composite_scores(df)

    # 정렬본 저장
    rank_df = df.sort_values(
        by=["composite_score", "ARI", "NMI", "category_delta_mean"],
        ascending=False,
    ).reset_index(drop=True)

    rank_cols = [
        "embedding_model",
        "model_short",
        "ARI",
        "NMI",
        "V_measure",
        "Homogeneity",
        "Completeness",
        "Silhouette",
        "category_delta_mean",
        "cluster_delta_mean",
        "embedding_time_ms_per_sample",
        "kmeans_fit_time_ms_per_sample",
        "kmeans_predict_time_ms_per_sample",
        "quality_score",
        "speed_score",
        "composite_score",
    ]
    rank_cols = [c for c in rank_cols if c in rank_df.columns]

    rank_df[rank_cols].to_csv(
        OUTPUT_DIR / "model_ranking_summary.csv",
        index=False,
        encoding="utf-8-sig",
    )

    # -------------------------
    # 1) 핵심 성능 비교
    # -------------------------
    perf_metrics = [c for c in ["ARI", "NMI", "V_measure", "Silhouette"] if c in df.columns]
    if perf_metrics:
        save_grouped_metric_bar_plot(
            df=rank_df,
            model_col="model_short",
            metric_cols=perf_metrics,
            title="Embedding Model Performance Comparison",
            save_path=OUTPUT_DIR / "bar_performance_main_metrics.png",
        )

    # -------------------------
    # 2) cosine delta 비교
    # -------------------------
    for metric in ["category_delta_mean", "cluster_delta_mean"]:
        if metric in rank_df.columns:
            save_bar_plot(
                df=rank_df.sort_values(metric, ascending=False),
                x_col="model_short",
                y_col=metric,
                title=f"{metric} Comparison",
                save_path=OUTPUT_DIR / f"bar_{metric}.png",
                ylabel=metric,
            )

    # -------------------------
    # 3) 속도 비교
    # -------------------------
    speed_metrics = [
        c for c in [
            "embedding_time_ms_per_sample",
            "kmeans_fit_time_ms_per_sample",
            "kmeans_predict_time_ms_per_sample",
        ] if c in df.columns
    ]
    if speed_metrics:
        save_grouped_metric_bar_plot(
            df=rank_df.sort_values(by="embedding_time_ms_per_sample", ascending=True),
            model_col="model_short",
            metric_cols=speed_metrics,
            title="Speed Comparison (ms per sample)",
            save_path=OUTPUT_DIR / "bar_speed_metrics.png",
        )

    # -------------------------
    # 4) 개별 지표 막대그래프
    # -------------------------
    individual_metrics = [
        "ARI",
        "NMI",
        "V_measure",
        "Homogeneity",
        "Completeness",
        "Silhouette",
        "category_delta_mean",
        "cluster_delta_mean",
        "embedding_time_ms_per_sample",
        "kmeans_fit_time_ms_per_sample",
        "kmeans_predict_time_ms_per_sample",
        "composite_score",
    ]
    individual_metrics = [m for m in individual_metrics if m in rank_df.columns]

    for metric in individual_metrics:
        ascending = metric in LOWER_IS_BETTER
        metric_df = rank_df.sort_values(metric, ascending=ascending)

        save_bar_plot(
            df=metric_df,
            x_col="model_short",
            y_col=metric,
            title=f"{metric} Comparison",
            save_path=OUTPUT_DIR / f"bar_{metric}.png",
            ylabel=metric,
        )

    # -------------------------
    # 5) 상관관계 heatmap
    # -------------------------
    heatmap_cols = [
        "ARI",
        "NMI",
        "V_measure",
        "Homogeneity",
        "Completeness",
        "Silhouette",
        "category_delta_mean",
        "cluster_delta_mean",
        "embedding_time_ms_per_sample",
        "kmeans_fit_time_ms_per_sample",
        "kmeans_predict_time_ms_per_sample",
        "composite_score",
    ]
    heatmap_cols = [c for c in heatmap_cols if c in rank_df.columns]
    if len(heatmap_cols) >= 2:
        save_heatmap(
            df=rank_df,
            cols=heatmap_cols,
            title="Metric Correlation Heatmap",
            save_path=OUTPUT_DIR / "heatmap_metric_correlations.png",
        )

    # -------------------------
    # 6) 보기 좋은 텍스트 요약 저장
    # -------------------------
    top_model = rank_df.iloc[0]

    summary_lines = []
    summary_lines.append("Embedding model comparison summary")
    summary_lines.append("=" * 50)
    summary_lines.append(f"Top model: {top_model['embedding_model']}")
    if "ARI" in top_model:
        summary_lines.append(f"ARI: {top_model['ARI']:.6f}")
    if "NMI" in top_model:
        summary_lines.append(f"NMI: {top_model['NMI']:.6f}")
    if "V_measure" in top_model:
        summary_lines.append(f"V_measure: {top_model['V_measure']:.6f}")
    if "category_delta_mean" in top_model:
        summary_lines.append(f"category_delta_mean: {top_model['category_delta_mean']:.6f}")
    if "cluster_delta_mean" in top_model:
        summary_lines.append(f"cluster_delta_mean: {top_model['cluster_delta_mean']:.6f}")
    if "embedding_time_ms_per_sample" in top_model:
        summary_lines.append(f"embedding_time_ms_per_sample: {top_model['embedding_time_ms_per_sample']:.6f}")
    if "kmeans_fit_time_ms_per_sample" in top_model:
        summary_lines.append(f"kmeans_fit_time_ms_per_sample: {top_model['kmeans_fit_time_ms_per_sample']:.6f}")
    if "kmeans_predict_time_ms_per_sample" in top_model:
        summary_lines.append(f"kmeans_predict_time_ms_per_sample: {top_model['kmeans_predict_time_ms_per_sample']:.6f}")
    if "composite_score" in top_model:
        summary_lines.append(f"composite_score: {top_model['composite_score']:.6f}")

    summary_text = "\n".join(summary_lines)
    with open(OUTPUT_DIR / "summary.txt", "w", encoding="utf-8") as f:
        f.write(summary_text)

    print("[INFO] 분석 완료")
    print(f"[INFO] saved -> {OUTPUT_DIR}")
    print("\n[TOP MODEL]")
    print(top_model[rank_cols])


if __name__ == "__main__":
    main()