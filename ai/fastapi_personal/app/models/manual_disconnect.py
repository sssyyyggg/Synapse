from sqlalchemy import BigInteger, Column
from app.core.database import Base


class ManualDisconnect(Base):
    __tablename__ = 'manual_disconnect'

    manual_disconnect_id = Column(BigInteger, primary_key=True, index=True)
    user_id = Column(BigInteger, nullable=False, index=True)
    note1id = Column(BigInteger, nullable=False, index=True)
    note2id = Column(BigInteger, nullable=False, index=True)
