# 1단계: 빌드 (JDK 17 사용)
FROM eclipse-temurin:17-jdk-jammy AS build
WORKDIR /app
COPY . .
RUN chmod +x ./gradlew
RUN ./gradlew clean bootJar -x test

# 2단계: 실행 (JRE 17 사용)
FROM eclipse-temurin:17-jre-jammy
WORKDIR /app
COPY --from=build /app/build/libs/*.jar app.jar

# JVM 메모리 최적화 (16GB RAM 서버 기준 2GB 할당)
ENTRYPOINT ["java", "-Xmx2g", "-Xms2g", "-Duser.timezone=Asia/Seoul", "-jar", "app.jar"]