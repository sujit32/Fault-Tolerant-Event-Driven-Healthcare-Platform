FROM eclipse-temurin:21-jre
ARG SYNTHEA_VERSION=v3.4.0
ARG SYNTHEA_SHA256=38678aab1e667d26671163824aad60ee5e30fa366f3d59d5ea5765ebb5702432
WORKDIR /synthea
ADD https://github.com/synthetichealth/synthea/releases/download/${SYNTHEA_VERSION}/synthea-with-dependencies.jar synthea.jar
RUN echo "${SYNTHEA_SHA256}  synthea.jar" | sha256sum -c -
ENTRYPOINT ["java", "-jar", "/synthea/synthea.jar"]