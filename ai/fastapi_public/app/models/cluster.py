from sqlalchemy import BigInteger, Column, ForeignKey, Text
from app.core.database import Base


class Cluster(Base):
    __tablename__ = 'cluster'

    cluster_id = Column(BigInteger, primary_key=True, index=True)
    session_id = Column(BigInteger, ForeignKey('clustering_session.session_id'), nullable=False, index=True)
    centroid_vector = Column(Text, nullable=False)
