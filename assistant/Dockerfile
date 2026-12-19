FROM maven:3.9-eclipse-temurin-21 AS compiler
WORKDIR /opt/service
COPY pom.xml .
COPY src/ src/
RUN mvn -B -ntp clean package
FROM eclipse-temurin:21-jre-alpine
WORKDIR /opt/service
COPY --from=compiler /opt/service/target/qc-assistant-1.0.0.jar ./app.jar
USER 10001
EXPOSE 8080
ENTRYPOINT ["java","-XX:MaxRAMPercentage=70.0","-jar","app.jar"]
