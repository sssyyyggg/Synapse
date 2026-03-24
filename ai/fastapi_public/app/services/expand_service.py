import json
import numpy as np
from sqlalchemy.orm import Session
from fastapi import HTTPException

from app.models.note import Note
from app.models.note_embedding import NoteEmbedding
from app.schemas.expand import ExpandAiRequest, ExpandAiResponse, AiNode, AiEdge

def cosine_similarity(v1: np.ndarray, v2: np.ndarray) -> float:
    # 코사인 유사도 계산 헬퍼 함수
    return float(np.dot(v1, v2) / (np.linalg.norm(v1) * np.linalg.norm(v2)))

class ExpandService:
    def process_expand(self, db: Session, request: ExpandAiRequest) -> ExpandAiResponse:
        # 1. Base Note 임베딩 및 제목 조회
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

        surviving_nodes = [] # (note_id, title, vector, sim_to_base)
        nodes_result = []
        edges_result = []

        # Base 노트 자신도 노드 목록에 추가 (유사도 1.0)
        nodes_result.append(AiNode(noteId=request.baseNoteId, title=base_title, similarity=1.0))

        # ---------------------------------------------------------
        # 💡 PHASE 1: 등장 임계치(Appearance Threshold) 필터링
        # ---------------------------------------------------------
        for note_id, title, embed_str in candidates:
            if note_id == request.baseNoteId:
                continue
                
            candidate_vector = np.array(json.loads(embed_str))
            sim_to_base = round(cosine_similarity(base_vector, candidate_vector), 4)
            
            # 베이스 노트와의 유사도가 '등장 임계치' 이상인 녀석들만 살아남음!
            if sim_to_base >= request.appearanceThreshold:
                surviving_nodes.append((note_id, title, candidate_vector, sim_to_base))
                nodes_result.append(AiNode(noteId=note_id, title=title, similarity=sim_to_base))
                
                # 베이스 노트와 이 생존 노드 사이의 '연결' 여부도 검사
                if sim_to_base >= request.connectionThreshold:
                    edges_result.append(AiEdge(fromNoteId=request.baseNoteId, toNoteId=note_id, similarity=sim_to_base))

        # ---------------------------------------------------------
        # 💡 PHASE 2: 연결 임계치(Connection Threshold) 적용
        # ---------------------------------------------------------
        # 살아남은 생존자들끼리의 유사도를 모두 계산하여 간선 긋기 (O(N^2) 이지만 N이 확 줄었음!)
        num_survivors = len(surviving_nodes)
        for i in range(num_survivors):
            id_i, _, vec_i, _ = surviving_nodes[i]
            for j in range(i + 1, num_survivors):
                id_j, _, vec_j, _ = surviving_nodes[j]
                
                sim_ij = round(cosine_similarity(vec_i, vec_j), 4)
                
                # 두 노드 간의 유사도가 '연결 임계치' 이상이면 간선 추가!
                if sim_ij >= request.connectionThreshold:
                    edges_result.append(AiEdge(fromNoteId=id_i, toNoteId=id_j, similarity=sim_ij))

        return ExpandAiResponse(nodes=nodes_result, edges=edges_result)