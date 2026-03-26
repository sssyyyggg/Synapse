// 우주 컨셉에 어울리는 10가지 부드러운 파스텔 톤 색상 팔레트
const CLUSTER_COLORS = [
  '#7dd3fc', // 파스텔 하늘색 (cyan-300)
  '#f9a8d4', // 파스텔 분홍색 (pink-300)
  '#c4b5fd', // 파스텔 보라색 (purple-300)
  '#6ee7b7', // 파스텔 에메랄드 (emerald-300)
  '#fcd34d', // 파스텔 노란색 (amber-300)
  '#fda4af', // 파스텔 장미색 (rose-300)
  '#a5b4fc', // 파스텔 남색 (indigo-300)
  '#5eead4', // 파스텔 민트 (teal-300)
  '#fde047', // 파스텔 레몬색 (yellow-300)
  '#fca5a5', // 파스텔 빨강 (red-300)
];

/**
 * 클러스터 ID를 기반으로 고유한 색상(Hex)을 반환합니다.
 * 유저마다 클러스터 ID(1, 2, 3...)가 다르더라도 항상 배열 내의 예쁜 색상을 매핑해줍니다.
 * @param clusterId 백엔드에서 받아온 노드의 클러스터 ID
 * @returns 매핑된 Hex 색상 코드
 */
export const getClusterColor = (clusterId?: number | null): string => {
  if (clusterId == null) {
    // 클러스터가 없는 노드(기본 상태)의 색상을 밝게 빛나는 흰색으로 유지
    return '#ffffff'; 
  }
  
  // ID가 아무리 커져도 배열 길이(10) 안에서 안전하게 순환하여 색상을 부여합니다.
  const index = clusterId % CLUSTER_COLORS.length;
  return CLUSTER_COLORS[index];
};