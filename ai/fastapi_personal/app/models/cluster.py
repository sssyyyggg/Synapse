from sqlalchemy import BigInteger, Column, ForeignKey, Integer, JSON
from app.core.database import Base


class Cluster(Base):
    __tablename__ = "Cluster"

    cluster_id = Column(BigInteger, primary_key=True, index=True)
    session_id = Column(BigInteger, ForeignKey("Clustering_Session.session_id"), nullable=False, index=True)
    cluster_idx = Column(Integer, nullable=False)
    centroid_vector = Column(JSON, nullable=False)