from sqlalchemy import BigInteger, Column, ForeignKey, UniqueConstraint
from app.core.database import Base


class NoteClusterMapping(Base):
    __tablename__ = "note_cluster_mapping"
    __table_args__ = (
        UniqueConstraint("note_id", name="uq_note_cluster_mapping_note_id"),
    )

    map_id = Column(BigInteger, primary_key=True, index=True)
    cluster_id = Column(BigInteger, ForeignKey("cluster.cluster_id"), nullable=False, index=True)
    note_id = Column(BigInteger, ForeignKey("note.note_id"), nullable=False, index=True)