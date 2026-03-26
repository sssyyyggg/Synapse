// 우주 컨셉에 어울리는 10가지 네온/파스텔 톤 색상 팔레트
const CLUSTER_COLORS = [
  '#38bdf8', // 하늘색 (cyan-400)
  '#f472b6', // 분홍색 (pink-400)
  '#a78bfa', // 보라색 (purple-400)
  '#34d399', // 에메랄드 (emerald-400)
  '#fbbf24', // 노란색 (amber-400)
  '#fb7185', // 장미색 (rose-400)
  '#818cf8', // 남색 (indigo-400)
  '#2dd4bf', // 민트 (teal-400)
  '#facc15', // 짙은 노랑 (yellow-400)
  '#f87171', // 빨강 (red-400)
];

/**
 * 클러스터 ID를 기반으로 고유한 색상(Hex)을 반환합니다.
 * 유저마다 클러스터 ID(1, 2, 3...)가 다르더라도 항상 배열 내의 예쁜 색상을 매핑해줍니다.
 * @param clusterId 백엔드에서 받아온 노드의 클러스터 ID
 * @returns 매핑된 Hex 색상 코드
 */
export const getClusterColor = (clusterId?: number | null): string => {
  if (clusterId == null) {
    // 💡 수정: 클러스터가 없는 노드(기본 상태)의 색상을 밝게 빛나는 흰색으로 변경
    return '#ffffff'; // 순백색 (가장 밝게 빛나는 기본 별)
  }
  
  // ID가 아무리 커져도 배열 길이(10) 안에서 안전하게 순환하여 색상을 부여합니다.
  const index = clusterId % CLUSTER_COLORS.length;
  return CLUSTER_COLORS[index];
};