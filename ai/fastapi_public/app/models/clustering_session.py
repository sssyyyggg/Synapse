from sqlalchemy import BigInteger, Boolean, Column
from app.core.database import Base


class ClusteringSession(Base):
    __tablename__ = 'clustering_session'

    session_id = Column(BigInteger, primary_key=True, index=True)
    user_id = Column(BigInteger, nullable=True, index=True)
    is_active = Column(Boolean, nullable=False, default=False)
