from sqlalchemy import BigInteger, Boolean, Column, DateTime
from sqlalchemy.sql import func
import datetime import datetime
from app.core.database import Base


class EdgeSession(Base):
    __tablename__ = "edge_session"

    edge_session_id = Column(BigInteger, primary_key=True, index=True)
    user_id = Column(BigInteger, nullable=False, index=True)
    created_at = Column(DateTime, nullable=False, default=datetime.now, server_default=func.now())
    is_active = Column(Boolean, nullable=False, default=True)