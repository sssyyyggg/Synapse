# 데이터 전처리
- AIHUB DATA를 우리 서비스의 더미 데이터로 변환하기 위한 전처리

## ERD Notes Entity 
- 노트ID(note_id)
- 유저ID(user_id)
- 카테고리ID(category_id) : 사용자가 지정하는 카테고리 태그
- 제목(title)
- 내용(content)
- 공개범위(visibility) : PRIVATE, PUBLIC, FRIEND
- 작성유저(created_by) : 노트 소유자 user_id
- 수정일자(updated_at)
- 삭제일자(deleted_at)
- 코어노트(is_core)
- 노트기반 확장여부(from_expand) : 해당 노트가 expand 에서 퍼온 노트인지 여부

## 더미 데이터 형식
- 대부분 사용자가 작성하는 노트에 대한 더미 데이터를 활용할 것.
1. 제목
2. 내용

## 전처리 데이터 저장 형식
- 대부분 사용자가 작성하는 노트에 대한 더미 데이터를 활용할 것.
1. 제목
2. 내용
3. 데이터 출처(from)
4. 분류(category)
5. 출처 데이터셋 이름(dataset)
6. 학습/검증/테스트셋 여부(split)