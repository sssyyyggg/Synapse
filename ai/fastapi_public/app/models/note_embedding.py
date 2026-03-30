from sqlalchemy import BigInteger, Column, Text
from app.core.database import Base

class NoteEmbedding(Base):
    __tablename__ = 'note_embedding'

    note_id = Column(BigInteger, primary_key=True, index=True)
    embed1 = Column(Text, nullable=True) # JSON Array string (ex: "[-0.045, ...]")
    embed2 = Column(Text, nullable=True)
    embed3 = Column(Text, nullable=True)
    summary = Column(Text, nullable=True)