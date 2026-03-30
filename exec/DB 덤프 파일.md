## 3. DB 덤프 파일 최신본

* **더미데이터 삽입 법:** 다음의 과정으로 삽입합. 2000여건의 노트 데이터라 너무 방대하여, 데이터 자체는 미포함.
* **적용 방법:**
```
# 터널링으로 Kafka 길 뚫기 
autossh -M 0 -N \
  -i ~/.ssh/J14A203T.pem \
  -o "ServerAliveInterval 30" \
  -o "ServerAliveCountMax 3" \
  -o "ExitOnForwardFailure yes" \
  -L 19093:127.0.0.1:19093 \
  ubuntu@j14a203a.p.ssafy.io

# 터널링으로 MySQL 길 뚫기
autossh -M 0 -N \
  -i ~/.ssh/J14A203T.pem \
  -o "ServerAliveInterval 30" \
  -o "ServerAliveCountMax 3" \
  -o "ExitOnForwardFailure yes" \
  -L 23306:127.0.0.1:13306 \
  ubuntu@j14a203.p.ssafy.io

# 터널링 접속 가능 확인
nc -vz 127.0.0.1 19093
nc -vz 127.0.0.1 23306

# fastapi_ai_inference 내의 .venv 활성화
source .venv/bin/activate

# dependency 설치
pip install torch==2.9.0 --index-url https://download.pytorch.org/whl/cu129
pip install -r requirements.txt

# 실행
sh run.sh
```
