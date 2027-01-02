# Semente opcional do ~/.m2. O CI a troca com --build-context m2=<pasta>; sem isso, o Maven baixa o que faltar.
FROM scratch AS m2

# Imagens base fixadas por digest (tag legível + digest do índice multi-arquitetura).
# O Dependabot (ecossistema docker) atualiza tag e digest juntos.
# Estágio de Build
FROM eclipse-temurin:25-jdk-jammy@sha256:511b1bc3d37a73f53a66a5bb38f15ec4564214eb4db3ecc3dad364352e7429e5 AS build
WORKDIR /workspace/app
COPY mvnw .
COPY .mvn .mvn
COPY pom.xml .
COPY src src
# O cache fica no builder, fora da imagem, e começa com o conteúdo de m2.
RUN --mount=type=cache,id=oriens-m2,target=/root/.m2,from=m2,sharing=locked \
    ./mvnw -B -ntp clean package -DskipTests

# Estágio de Produção
FROM eclipse-temurin:25-jre-jammy@sha256:61902da0fe68cdaaf5f17c467b2caefad3fe5c82c8de7bc5a994b6d3cb32c9d0
# Apply Ubuntu's glibc security updates while the pinned Temurin image catches up (USN-9730-1).
RUN apt-get update \
    && DEBIAN_FRONTEND=noninteractive apt-get install -y --no-install-recommends --only-upgrade libc6 libc-bin locales \
    && rm -rf /var/lib/apt/lists/* \
    && groupadd --gid 10001 oriens \
    && useradd --uid 10001 --gid 10001 --no-create-home oriens \
    && install -d -m 0750 -o 10001 -g 10001 /opt/oriens-uploads
WORKDIR /app
COPY --from=build /workspace/app/target/*.jar app.jar
COPY healthcheck.sh .
USER 10001:10001
EXPOSE 8080
HEALTHCHECK --interval=5s --timeout=3s --start-period=330s --retries=6 \
    CMD ["bash", "/app/healthcheck.sh"]
ENTRYPOINT ["java", "-jar", "app.jar"]
