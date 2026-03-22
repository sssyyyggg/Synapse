from sqlalchemy import BigInteger, Column, ForeignKey, Text, JSON
from app.core.database import Base


class NoteEmbedding(Base):
    __tablename__ = "Note_Embedding"

    note_id = Column(BigInteger, ForeignKey("Note.note_id"), primary_key=True, index=True)
    summary = Column(Text, nullable=True)
    embed1 = Column(JSON, nullable=False)