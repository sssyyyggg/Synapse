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

# fastapi_ai_inference 내의 .venv 활성화
source .venv/bin/activate


# 터널링 접속 가능 확인
nc -vz 127.0.0.1 19093
nc -vz 127.0.0.1 23306