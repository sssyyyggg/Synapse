from sqlalchemy import BigInteger, Column, DateTime, Float
from sqlalchemy.sql import func

from app.core.database import Base


class UserPrivateThreshold(Base):
    __tablename__ = "user_private_threshold"

    user_id = Column(BigInteger, primary_key=True, index=True)
    threshold = Column(Float, nullable=False)
    mean = Column(Float, nullable=False)
    std = Column(Float, nullable=False)
    edge_count = Column(BigInteger, nullable=False)
    updated_at = Column(
        DateTime,
        nullable=False,
        server_default=func.now(),
        onupdate=func.now(),
    )