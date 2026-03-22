from sqlalchemy import BigInteger, Boolean, Column, ForeignKey, Float, UniqueConstraint
from app.core.database import Base


class Edge(Base):
    __tablename__ = "Edge"
    __table_args__ = (
        UniqueConstraint("edge_session_id", "note1_id", "note2_id", name="uq_edge_session_note_pair"),
    )

    edge_id = Column(BigInteger, primary_key=True, index=True)
    edge_session_id = Column(BigInteger, ForeignKey("Edge_Session.edge_session_id"), nullable=False, index=True)
    note1_id = Column(BigInteger, nullable=False, index=True)
    note2_id = Column(BigInteger, nullable=False, index=True)
    similarity_score = Column(Float, nullable=False)
    is_auto_connected = Column(Boolean, nullable=False, default=False)