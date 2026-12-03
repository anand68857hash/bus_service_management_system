FROM eclipse-temurin:17-jdk-alpine
WORKDIR /app
COPY frontend ./frontend
COPY src ./src
RUN javac -d out src/*.java
EXPOSE 8080
CMD ["java", "-cp", "out", "Main"]
