from sqlalchemy import BigInteger, Boolean, Column, DateTime
from sqlalchemy.sql import func
from datetime import datetime
from app.core.database import Base


class ClusteringSession(Base):
    __tablename__ = "clustering_session"

    session_id = Column(BigInteger, primary_key=True, index=True)
    user_id = Column(BigInteger, nullable=False, index=True)
    created_at = Column(DateTime, nullable=False, default=datetime.now(), server_default=func.now())
    is_active = Column(Boolean, nullable=False, default=True)