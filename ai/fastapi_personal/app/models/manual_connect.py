from sqlalchemy import BigInteger, Column
from app.core.database import Base


class ManualConnect(Base):
    __tablename__ = 'manual_connect'

    manual_connect_id = Column(BigInteger, primary_key=True, index=True)
    user_id = Column(BigInteger, nullable=False, index=True)
    note1_id = Column('note1id', BigInteger, nullable=False, index=True)
    note2_id = Column('note2id', BigInteger, nullable=False, index=True)
