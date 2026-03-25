import json
import numpy as np
from sqlalchemy.orm import Session
from fastapi import HTTPException

from app.models.note import Note
from app.models.note_embedding import NoteEmbedding
from app.schemas.expand import ExpandAiRequest, ExpandAiResponse, AiNode, AiEdge

def cosine_similarity(v1: np.ndarray, v2: np.ndarray) -> float:
    norm1, norm2 = np.linalg.norm(v1), np.linalg.norm(v2)
    if norm1 == 0 or norm2 == 0:
        return 0.0
    return float(np.dot(v1, v2) / (norm1 * norm2))

class ExpandService:
    def process_expand(self, db: Session, request: ExpandAiRequest) -> ExpandAiResponse:
        # 1. Base Note 임베딩 조회
        base_record = (
            db.query(Note.title, NoteEmbedding.embed1)
            .join(NoteEmbedding, Note.note_id == NoteEmbedding.note_id)
            .filter(Note.note_id == request.baseNoteId)
            .first()
        )
        if not base_record or not base_record.embed1:
            raise HTTPException(status_code=404, detail="Base note embedding not found")
            
        base_title, base_embed_str = base_record
        base_vector = np.array(json.loads(base_embed_str))

        # 2. 후보 노트들 한 번에 조회
        candidates = (
            db.query(Note.note_id, Note.title, NoteEmbedding.embed1)
            .join(NoteEmbedding, Note.note_id == NoteEmbedding.note_id)
            .filter(Note.note_id.in_(request.candidateNoteIds))
            .filter(NoteEmbedding.embed1.isnot(None))
            .all()
        )

        # 예외: 비교할 후보가 아예 없는 경우
        if not candidates:
            return ExpandAiResponse(
                nodes=[AiNode(noteId=request.baseNoteId, title=base_title, similarity=1.0)], 
                edges=[], 
                threshold=0.0
            )

        candidate_data = []
        sims_to_base = []

        # 3. Base 대비 유사도 계산
        for note_id, title, embed_str in candidates:
            if note_id == request.baseNoteId:
                continue
            candidate_vector = np.array(json.loads(embed_str))
            sim = round(cosine_similarity(base_vector, candidate_vector), 4)
            
            sims_to_base.append(sim)
            candidate_data.append((note_id, title, candidate_vector, sim))

        # ---------------------------------------------------------
        # 💡 PHASE 1: 등장 임계치(Appearance Threshold) 동적 설정 & 필터링
        # 최소 0.45는 넘어야 하며, 유사도가 너무 많으면 상위 50%(중간값)로 잘라냄
        # ---------------------------------------------------------
        if sims_to_base:
            dynamic_appear_thresh = max(0.45, float(np.percentile(sims_to_base, 50)))
        else:
            dynamic_appear_thresh = 0.45

        surviving_nodes = []
        nodes_result = [AiNode(noteId=request.baseNoteId, title=base_title, similarity=1.0)]

        for note_id, title, vec, sim in candidate_data:
            if sim >= dynamic_appear_thresh:
                surviving_nodes.append((note_id, title, vec, sim))
                nodes_result.append(AiNode(noteId=note_id, title=title, similarity=sim))

        # ---------------------------------------------------------
        # 💡 PHASE 2: 연결 임계치(Connection Threshold) 동적 설정 & 간선 긋기
        # ---------------------------------------------------------
        pairwise_sims = []
        edge_candidates = []
        num_survivors = len(surviving_nodes)

        for i in range(num_survivors):
            id_i, _, vec_i, sim_to_base = surviving_nodes[i]
            
            # Base 노트와 생존 노드 간의 간선 추가
            pairwise_sims.append(sim_to_base)
            edge_candidates.append((request.baseNoteId, id_i, sim_to_base))
            
            # 생존 노드들끼리의 간선 추가
            for j in range(i + 1, num_survivors):
                id_j, _, vec_j, _ = surviving_nodes[j]
                sim_ij = round(cosine_similarity(vec_i, vec_j), 4)
                
                pairwise_sims.append(sim_ij)
                edge_candidates.append((id_i, id_j, sim_ij))

        # 선이 거미줄처럼 너무 많아지는 것을 방지 (상위 30%만 연결, 최소 보장 0.6)
        if pairwise_sims:
            dynamic_conn_thresh = max(0.60, float(np.percentile(pairwise_sims, 70)))
        else:
            dynamic_conn_thresh = 0.60

        # 최종 간선 필터링
        edges_result = []
        for from_id, to_id, sim in edge_candidates:
            if sim >= dynamic_conn_thresh:
                edges_result.append(AiEdge(fromNoteId=from_id, toNoteId=to_id, similarity=sim))

        # 4. Spring Boot가 기대하는 최종 스키마로 응답 (threshold 파라미터에 연결 임계치 전달)
        return ExpandAiResponse(
            nodes=nodes_result, 
            edges=edges_result,
            threshold=round(dynamic_conn_thresh, 4)
        )