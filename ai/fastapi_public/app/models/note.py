from sqlalchemy import BigInteger, Column, String, Text, Integer
from app.core.database import Base

class Note(Base):
    __tablename__ = 'note'

    note_id = Column(BigInteger, primary_key=True, index=True)
    user_id = Column(BigInteger, nullable=True, index=True) # Public 노트는 여기가 NULL입니다!
    title = Column(String(255), nullable=False)
    content = Column(Text, nullable=True)
    visibility = Column(String(50), nullable=True) # PUBLIC or PRIVATE
    category_id = Column(BigInteger, nullable=True)
    
    # (필요에 따라 created_at 등 다른 컬럼들을 추가하시면 됩니다)