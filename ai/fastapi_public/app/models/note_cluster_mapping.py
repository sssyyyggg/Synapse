from sqlalchemy import BigInteger, Column, ForeignKey
from app.core.database import Base


class NoteClusterMapping(Base):
    __tablename__ = 'note_cluster_mapping'

    map_id = Column(BigInteger, primary_key=True, index=True)
    cluster_id = Column(BigInteger, ForeignKey('cluster.cluster_id'), nullable=False, index=True)
    note_id = Column(BigInteger, ForeignKey('note.note_id'), nullable=False, index=True)
