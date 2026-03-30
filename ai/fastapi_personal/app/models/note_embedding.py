from sqlalchemy import BigInteger, Column, ForeignKey, Text, JSON
from app.core.database import Base


class NoteEmbedding(Base):
    __tablename__ = "note_embedding"

    note_id = Column(BigInteger, ForeignKey("note.note_id"), primary_key=True, index=True)
    summary = Column(Text, nullable=False)
    embed1 = Column(JSON, nullable=False)