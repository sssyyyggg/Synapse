from __future__ import annotations

import json

import numpy as np
from fastapi import HTTPException
from sqlalchemy.orm import Session

from app.models.note import Note
from app.models.note_embedding import NoteEmbedding
from app.schemas.expand import AiEdge, AiNode, ExpandAiRequest, ExpandAiResponse
from app.services.public_cluster_service import PublicClusterService


class ExpandService:
    def __init__(self) -> None:
        self.public_cluster_service = PublicClusterService()

    def _cosine_similarity(self, v1: np.ndarray, v2: np.ndarray) -> float:
        norm1, norm2 = np.linalg.norm(v1), np.linalg.norm(v2)
        if norm1 == 0 or norm2 == 0:
            return 0.0
        return float(np.dot(v1, v2) / (norm1 * norm2))

    def _get_base_note(self, db: Session, note_id: int) -> tuple[str, np.ndarray]:
        row = (
            db.query(Note.title, NoteEmbedding.embed1)
            .join(NoteEmbedding, Note.note_id == NoteEmbedding.note_id)
            .filter(Note.note_id == note_id)
            .first()
        )
        if not row or not row.embed1:
            raise HTTPException(status_code=404, detail='Base note embedding not found')
        return row.title, np.array(json.loads(row.embed1), dtype=float)

    def process_expand(self, db: Session, request: ExpandAiRequest) -> ExpandAiResponse:
        base_title, base_vector = self._get_base_note(db, request.baseNoteId)

        # cluster_id / centroid_vector는 수시로 바뀔 수 있으므로 요청 시점마다 새로 조회
        base_cluster_id = self.public_cluster_service.ensure_note_cluster_assigned(db, request.baseNoteId)
        db.commit()

        candidates = self.public_cluster_service.get_same_cluster_candidates(
            db=db,
            cluster_id=base_cluster_id,
            base_note_id=request.baseNoteId,
        )

        if not candidates:
            return ExpandAiResponse(
                nodes=[AiNode(noteId=request.baseNoteId, title=base_title, similarity=1.0)],
                edges=[],
                threshold=0.0,
            )

        candidate_data: list[tuple[int, str, np.ndarray, float]] = []
        sims_to_base: list[float] = []

        for note_id, title, embed_str in candidates:
            candidate_vector = np.array(json.loads(embed_str), dtype=float)
            sim = round(self._cosine_similarity(base_vector, candidate_vector), 4)
            sims_to_base.append(sim)
            candidate_data.append((int(note_id), title, candidate_vector, sim))

        dynamic_appear_thresh = (
            max(0.55, float(np.percentile(sims_to_base, 70))) 
            if sims_to_base
            else 0.55
        )
        dynamic_appear_thresh = round(dynamic_appear_thresh, 4)

        surviving_nodes: list[tuple[int, str, np.ndarray, float]] = []
        nodes_result = [AiNode(noteId=request.baseNoteId, title=base_title, similarity=1.0)]
        for note_id, title, vec, sim in candidate_data:
            if sim >= dynamic_appear_thresh:
                surviving_nodes.append((note_id, title, vec, sim))
                nodes_result.append(AiNode(noteId=note_id, title=title, similarity=sim))

        if not surviving_nodes:
            return ExpandAiResponse(nodes=nodes_result, edges=[], threshold=0.0)

        all_nodes = [(request.baseNoteId, base_title, base_vector, 1.0)] + surviving_nodes
        pairwise_sims: list[float] = []
        edge_candidates: list[tuple[int, int, float]] = []

        for i in range(len(all_nodes)):
            id_i, _, vec_i, _ = all_nodes[i]
            for j in range(i + 1, len(all_nodes)):
                id_j, _, vec_j, _ = all_nodes[j]
                sim_ij = round(self._cosine_similarity(vec_i, vec_j), 4)
                pairwise_sims.append(sim_ij)
                from_id, to_id = sorted((int(id_i), int(id_j)))
                edge_candidates.append((from_id, to_id, sim_ij))

        connection_thresh = round(float(np.percentile(pairwise_sims, 70)), 4) if pairwise_sims else 0.0
        edges_result = [
            AiEdge(fromNoteId=from_id, toNoteId=to_id, similarity=sim)
            for from_id, to_id, sim in edge_candidates
            if sim >= connection_thresh
        ]

        return ExpandAiResponse(nodes=nodes_result, edges=edges_result, threshold=connection_thresh)
