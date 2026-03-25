from sqlalchemy import BigInteger, Column, DateTime
from app.core.database import Base


class Note(Base):
    __tablename__ = 'note'

    note_id = Column(BigInteger, primary_key=True, index=True)
    user_id = Column(BigInteger, nullable=False, index=True)
    created_at = Column(DateTime, nullable=False)
    deleted_at = Column(DateTime, nullable=True)
