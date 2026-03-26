from sqlalchemy import BigInteger, Column, DateTime, String, Text
from app.core.database import Base


class Note(Base):
    __tablename__ = 'note'

    note_id = Column(BigInteger, primary_key=True, index=True)
    user_id = Column(BigInteger, nullable=True, index=True)
    title = Column(String(255), nullable=False)
    content = Column(Text, nullable=True)
    visibility = Column(String(50), nullable=True)
    category_id = Column(BigInteger, nullable=True)
    deleted_at = Column(DateTime, nullable=True)
