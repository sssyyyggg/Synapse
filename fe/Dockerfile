# 1단계: 빌드 (Node.js 20 사용)
FROM node:20-alpine AS build
WORKDIR /app
COPY package*.json ./
RUN npm install
COPY . .
RUN npm run build

# 2단계: 실행 (Nginx 사용)
FROM nginx:stable-alpine
# 빌드 결과물을 Nginx 기본 서빙 경로로 복사
COPY --from=build /app/dist /usr/share/nginx/html
# React Router 사용 시 404 에러 방지를 위한 설정 추가 (필요 시)
# COPY nginx.conf /etc/nginx/conf.d/default.conf 

EXPOSE 80
CMD ["nginx", "-g", "daemon off;"]