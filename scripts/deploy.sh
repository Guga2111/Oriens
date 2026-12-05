#!/usr/bin/env bash
set -euo pipefail

fail() {
    printf '::error::%s\n' "$1" >&2
    exit 1
}

build_release() {
    (
        cd apps/client
        npm ci
        npm run build
    )
    docker build --label "org.opencontainers.image.revision=${IMAGE_TAG}" -t "oriens-api:${IMAGE_TAG}" apps/api
}

upload_release() {
    ssh vps "mkdir -p ~/${REMOTE_DIR} ${WEB_ROOT}"
    if [[ -n "$IMAGE_REF" ]]; then
        scp "$SPA_DIR/oriens-spa-$RELEASE_TAG.tar.gz" "vps:${REMOTE_DIR}/.spa.next.tar.gz"
        scp "$DEPLOY_CONFIG_DIR/docker-compose-prod.yml" "vps:${REMOTE_DIR}/docker-compose-prod.next.yml"
    else
        docker save "oriens-api:${IMAGE_TAG}" | gzip | ssh vps 'gunzip | docker load'
        scp ops/compose/docker-compose-prod.yml "vps:${REMOTE_DIR}/docker-compose-prod.next.yml"
    fi
    if [[ "$ORIENS_NGINX_APPLY" == true ]]; then
        scp "${DEPLOY_CONFIG_DIR:-ops/nginx}/oriens.conf" "vps:${REMOTE_DIR}/oriens-nginx.next.conf"
    fi
}

write_environment() {
    local name value
    local -a names=(DB_URL DB_USER DB_PASSWORD JWT_SECRET API_PORT ORIENS_MCP_ENABLED)
    if [[ "${ORIENS_MCP_ENABLED:-}" == true ]]; then
        names+=(ORIENS_MCP_ISSUER ORIENS_MCP_FRONTEND ORIENS_MCP_ENCRYPTION_PASSWORD ORIENS_MCP_ENCRYPTION_SALT)
        if [[ -n "${ORIENS_MCP_OPENBOT_ENABLED:-}" ]]; then
            names+=(ORIENS_MCP_OPENBOT_ENABLED)
        fi
    fi
    # Validate all values before opening the remote file.
    for name in "${names[@]}"; do
        value="${!name:-}"
        [[ -n "$value" ]] || fail "Secret $name não configurado"
        case "$value" in
            *"'"*|*$'\n'*) fail "$name não pode conter aspas simples nem quebra de linha" ;;
        esac
    done
    [[ "$(printf '%s' "$JWT_SECRET" | wc -c)" -ge 64 ]] || fail "JWT_SECRET precisa de pelo menos 64 bytes"

    for name in "${names[@]}"; do
        printf "%s='%s'\n" "$name" "${!name}"
    done | ssh vps "cd ~/${REMOTE_DIR} && umask 077 && tmp=\$(mktemp .env.next.XXXXXX) && (trap 'rm -f \"\$tmp\"' EXIT; cat > \"\$tmp\" && mv -T -- \"\$tmp\" .env.next)"
}

restart_api() {
    ssh vps "IMAGE_TAG=${IMAGE_TAG} IMAGE_REF=${IMAGE_REF} SPA_SHA256=${SPA_SHA256:-} WEB_ROOT=${WEB_ROOT} REMOTE_DIR=${REMOTE_DIR} ROLLBACK_COMPATIBLE_PAIR=${ROLLBACK_COMPATIBLE_PAIR:-} ORIENS_NGINX_APPLY=${ORIENS_NGINX_APPLY} bash -s" <<'REMOTE'
set -euo pipefail
cd ~/"${REMOTE_DIR}"
# Compose gives inherited variables precedence over --env-file.
unset ORIENS_ATTACHMENT_SIGNING_SECRET
spa_stage=''
docker_config=''
web_index=''
web_asset=''
rollback_stage=''
latest_updated=false
cleanup() {
    rm -f -- .env.next docker-compose-prod.next.yml oriens-nginx.next.conf .spa.next.tar.gz
    if [[ -n "$spa_stage" ]]; then rm -rf -- "$spa_stage"; fi
    if [[ -n "$docker_config" ]]; then rm -rf -- "$docker_config"; fi
    if [[ -n "$web_index" ]]; then rm -f -- "$web_index"; fi
    if [[ -n "$web_asset" ]]; then rm -f -- "$web_asset"; fi
    if [[ -n "$rollback_stage" ]]; then rm -rf -- "$rollback_stage"; fi
}
trap cleanup EXIT

prepare_signing_secret() {
    local secret_file=.attachment-signing-secret secret entry
    if [[ ! -f "$secret_file" || -L "$secret_file" || ! -O "$secret_file" \
        || "$(stat -c '%a' "$secret_file")" != 600 ]]; then
        echo "::error::Provisione .attachment-signing-secret como arquivo privado do usuário de deploy."
        return 1
    fi
    secret=$(< "$secret_file")
    if [[ ! "$secret" =~ ^[0-9a-f]{64}$ ]]; then
        echo "::error::A chave de anexos precisa ser gerada com openssl rand -hex 32."
        return 1
    fi
    while IFS= read -r entry; do
        if [[ "$entry" == "JWT_SECRET='$secret'" ]]; then
            echo "::error::A chave de anexos precisa ser diferente de JWT_SECRET."
            return 1
        fi
    done < .env.next
    printf "ORIENS_ATTACHMENT_SIGNING_SECRET='%s'\n" "$secret" >> .env.next
}

prepare_tag_artifacts() {
    prepare_signing_secret
    printf '%s  .spa.next.tar.gz\n' "$SPA_SHA256" | sha256sum --check --strict
    spa_stage=$(mktemp -d .spa.next.XXXXXX)
    tar --no-same-owner --no-same-permissions -xzf .spa.next.tar.gz -C "$spa_stage"
    test -s "$spa_stage/index.html"

    docker_config=$(mktemp -d)
    # An explicit empty registry entry prevents discovery of the host credential store.
    printf '%s\n' '{"auths":{"ghcr.io":{}}}' > "$docker_config/config.json"
    docker --config "$docker_config" pull "$IMAGE_REF"
    if ! docker image inspect --format '{{range .RepoDigests}}{{println .}}{{end}}' "$IMAGE_REF" \
        | grep -Fx "$IMAGE_REF" > /dev/null; then
        echo "::error::O digest da imagem baixada não corresponde à release."
        return 1
    fi
    docker tag "$IMAGE_REF" "oriens-api:$IMAGE_TAG"
}

stage_spa() {
    # Never write directly into a file the current index may be serving.
    local entry destination file
    shopt -s dotglob nullglob globstar
    for entry in "$spa_stage"/**/*; do
        [[ -f "$entry" && "$entry" != "$spa_stage/index.html" ]] || continue
        destination="$WEB_ROOT/${entry#"$spa_stage/"}"
        if [[ -f "$destination" ]] && cmp -s -- "$entry" "$destination"; then
            continue
        fi
        mkdir -p -- "${destination%/*}"
        web_asset=$(mktemp "${destination%/*}/.asset.XXXXXX")
        cp -- "$entry" "$web_asset"
        chmod 0644 -- "$web_asset"
        mv -T -- "$web_asset" "$destination"
        web_asset=''
    done
    web_index=$(mktemp "$WEB_ROOT/.index.XXXXXX")
    install -m 0644 "$spa_stage/index.html" "$web_index"
    rollback_stage=$(mktemp -d .rollback.next.XXXXXX)
    for file in .env docker-compose-prod.yml; do
        if [[ -f "$file" ]]; then cp -p -- "$file" "$rollback_stage/"; fi
    done
}

promote_configuration() {
    if [[ -n "$previous_id" && "$previous_id" != "$candidate_id" ]]; then
        docker tag "$previous_id" oriens-api:previous || return 1
    fi
    mv -T -- .env.next .env &&
        mv -T -- docker-compose-prod.next.yml docker-compose-prod.yml &&
        docker tag "$candidate_id" oriens-api:latest || return 1
    latest_updated=true
}

restore_configuration() {
    local file failed=0
    for file in .env docker-compose-prod.yml; do
        if [[ -f "$rollback_stage/$file" ]]; then
            mv -T -- "$rollback_stage/$file" "$file" || failed=1
        else
            rm -f -- "$file" || failed=1
        fi
    done
    if [[ "$latest_updated" == true ]]; then
        if [[ -n "$previous_id" ]]; then
            docker tag "$previous_id" oriens-api:latest || failed=1
        else
            docker image rm oriens-api:latest > /dev/null || failed=1
        fi
    fi
    return "$failed"
}

image="oriens-api:${IMAGE_TAG}"
next() {
    ORIENS_API_TAG="$IMAGE_TAG" docker compose --env-file .env.next -f docker-compose-prod.next.yml "$@"
}

check_upload_permissions() {
    docker run --rm --network none --cap-drop ALL --security-opt no-new-privileges \
        --mount type=bind,src=/opt/oriens-uploads,dst=/opt/oriens-uploads \
        --entrypoint bash "$image" -ec '
            unavailable=$(find /opt/oriens-uploads \( -type d \( ! -readable -o ! -writable -o ! -executable \
                -o \( -perm -1000 ! -uid 10001 \) \) \
                -o -type f ! -readable -o ! -type f ! -type d \) -printf x -quit)
            test -z "$unavailable"
        '
}

image_revision() {
    docker image inspect --format '{{index .Config.Labels "org.opencontainers.image.revision"}}' "$1"
}

# Prints the OCI revision label of an image reference, or why it is unknown.
# Used by the divergence guard so the log alone is enough for a diagnosis.
# `index` on a missing label prints nothing with exit 0, so empty is unknown too.
revision_or_unknown() {
    [[ -n "$1" ]] || { printf '<sem referência>'; return 0; }
    local revision
    revision=$(image_revision "$1" 2>/dev/null || true)
    [[ -n "$revision" ]] || { printf '<sem imagem ou sem rótulo>'; return 0; }
    printf '%s' "$revision"
}

has_healthcheck() {
    [[ "$(docker image inspect --format '{{if .Config.Healthcheck}}{{index .Config.Healthcheck.Test 0}}{{end}}' "$1")" == CMD ]]
}

rollback_previous() {
    local approved_tag
    [[ -n "$previous_id" && -f .env && -f docker-compose-prod.yml ]] || return 1
    if [[ "$previous_id" == "$candidate_id" && "$running_id" == "$candidate_id" ]]; then
        # A retry of the active image restores its old config without changing the release.
        approved_tag="$IMAGE_TAG"
    else
        [[ "$ROLLBACK_COMPATIBLE_PAIR" == "$IMAGE_TAG:"* ]] || return 1
        approved_tag="${ROLLBACK_COMPATIBLE_PAIR#*:}"
        [[ "$approved_tag" != "$IMAGE_TAG" ]] || return 1
    fi
    [[ "$approved_tag" == "$(image_revision "$previous_id")" ]] || return 1
    [[ "$(docker image inspect --format '{{.Id}}' "oriens-api:${approved_tag}")" == "$previous_id" ]] || return 1
    has_healthcheck "$previous_id" || return 1

    if ! ORIENS_API_TAG="$approved_tag" docker compose --env-file .env -f docker-compose-prod.yml \
        up -d --wait --wait-timeout 360 api > /dev/null 2>&1; then
        stop_failed_image "$previous_id"
        return 1
    fi
    echo "Versão anterior ${approved_tag} restaurada e pronta."
}

stop_failed_image() {
    if [[ "$(docker container inspect --format '{{.Image}}' oriens-api 2>/dev/null)" == "$1" ]]; then
        docker container stop oriens-api >/dev/null || {
            echo "::error::Não foi possível parar a API com falha. Verifique o container na VPS."
            exit 1
        }
    fi
}

recover_api() {
    stop_failed_image "$candidate_id"
    if ! rollback_previous; then
        echo "::error::Rollback automático indisponível ou falhou. Siga o guia de recuperação antes de reabrir escritas."
    fi
}

preserve_readiness_diagnostics() {
    local sample
    if ! sample=$(umask 077 && mktemp .deploy-readiness.XXXXXX); then
        echo "::warning::Não foi possível preparar a amostra de diagnóstico no host."
        return
    fi
    # A failed or truncated sample must not delay restoring the previous container.
    timeout 10s docker logs --tail 100 oriens-api 2>&1 | head -c 65536 > "$sample" || true
    if mv -T -- "$sample" .deploy-last-readiness.log; then
        echo "Amostra privada preservada no host em .deploy-last-readiness.log."
    else
        rm -f -- "$sample" || true
        echo "::warning::Não foi possível conservar a amostra de diagnóstico no host."
    fi
}

if [[ -n "$IMAGE_REF" ]]; then
    prepare_tag_artifacts
elif [[ -e .attachment-signing-secret || -L .attachment-signing-secret ]]; then
    # Keep the host key when using the legacy SHA path during recovery.
    prepare_signing_secret
fi

candidate_id=$(docker image inspect --format '{{.Id}}' "$image")
if [[ "$(image_revision "$candidate_id")" != "$IMAGE_TAG" ]] || ! has_healthcheck "$candidate_id"; then
    echo "::error::A imagem candidata precisa corresponder ao SHA da publicação e ter healthcheck."
    exit 1
fi
next config -q
if ! check_upload_permissions; then
    echo "::error::Prepare as permissões de /opt/oriens-uploads para UID/GID 10001 antes de publicar."
    exit 1
fi
previous_id=$(docker image inspect --format '{{.Id}}' oriens-api:latest 2>/dev/null || true)
running_id=$(docker container inspect --format '{{if .State.Running}}{{.Image}}{{end}}' oriens-api 2>/dev/null || true)
if [[ -n "$running_id" && "$running_id" != "$previous_id" ]]; then
    echo "::error::A imagem em execução diverge da tag latest. Confira a versão ativa antes de publicar."
    echo "candidata:  ${candidate_id} (revisão ${IMAGE_TAG})"
    echo "tag latest: ${previous_id:-<tag ausente>} (revisão $(revision_or_unknown "$previous_id"))"
    echo "executando: ${running_id:-<container sem imagem em execução>} (revisão $(revision_or_unknown "$running_id"))"
    exit 1
fi
if [[ -n "$IMAGE_REF" ]]; then
    stage_spa
fi
if [[ "$ORIENS_NGINX_APPLY" == true ]]; then
    if ! sudo -n /usr/local/sbin/oriens-install-nginx < oriens-nginx.next.conf; then
        echo "::error::Falha ao instalar o Nginx. A API atual foi preservada."
        exit 1
    fi
fi
# The VPS observability stack shares this network with the API.
docker network inspect observability >/dev/null 2>&1 || docker network create observability >/dev/null

echo "Aguardando a prontidão da API ${IMAGE_TAG}..."
if ! next up -d --wait --wait-timeout 360 --force-recreate api > /dev/null 2>&1; then
    echo "::error::A API candidata não ficou pronta. Consulte os logs no host por um canal restrito."
    preserve_readiness_diagnostics
    recover_api
    exit 1
fi

if [[ -n "$IMAGE_REF" ]]; then
    if ! promote_configuration || ! mv -T -- "$web_index" "$WEB_ROOT/index.html"; then
        echo "::error::Não foi possível ativar o par de API e SPA."
        if ! restore_configuration; then
            echo "::error::Preserve a manutenção e recupere a configuração em $rollback_stage."
            rollback_stage=''
            stop_failed_image "$candidate_id"
            exit 1
        fi
        recover_api
        exit 1
    fi
    web_index=''
else
    promote_configuration
fi
echo "API ${IMAGE_TAG} pronta."
REMOTE
}

publish_release() {
    ORIENS_NGINX_APPLY=${ORIENS_NGINX_APPLY:-false}
    [[ "${REMOTE_DIR:-}" =~ ^[a-zA-Z0-9_][a-zA-Z0-9_./-]*$ ]] || fail "REMOTE_DIR precisa ser um caminho relativo à home da VPS"
    [[ "${WEB_ROOT:-}" =~ ^/[a-zA-Z0-9_./-]+$ ]] || fail "WEB_ROOT precisa ser um caminho absoluto na VPS"
    [[ "${API_PORT:-}" =~ ^[1-9][0-9]{0,4}$ ]] && (( API_PORT <= 65535 )) || fail "API_PORT precisa ser uma porta fixa entre 1 e 65535"
    [[ "${ROLLBACK_COMPATIBLE_PAIR:-}" =~ ^([a-f0-9]{40}:[a-f0-9]{40})?$ ]] || fail "ROLLBACK_COMPATIBLE_PAIR precisa conter os SHAs completos da candidata e da anterior"
    case "$ORIENS_NGINX_APPLY" in
        false) ;;
        true)
            [[ "$API_PORT" == 8080 && "$WEB_ROOT" == /var/www/oriens ]] || fail "O vhost exige API_PORT=8080 e WEB_ROOT=/var/www/oriens"
            ;;
        *) fail "ORIENS_NGINX_APPLY precisa ser true ou false" ;;
    esac

    upload_release
    write_environment
    restart_api
    if [[ -z "$IMAGE_REF" ]]; then
        # Publish only after Compose confirms the image's readiness probe.
        tar -C apps/client/dist -czf - . | ssh vps "tar -xzf - -C ${WEB_ROOT}"
    fi
}

[[ "$#" -eq 1 && "$1" =~ ^(build|publish|publish-tag)$ ]] || fail "Uso: scripts/deploy.sh {build|publish|publish-tag}"
[[ "${IMAGE_TAG:-}" =~ ^[a-f0-9]{40}$ ]] || fail "IMAGE_TAG precisa ser o SHA completo do commit"
cd "$(dirname "${BASH_SOURCE[0]}")/.."

case "$1" in
    build) build_release ;;
    publish)
        IMAGE_REF=''
        DEPLOY_CONFIG_DIR=''
        publish_release
        ;;
    publish-tag)
        [[ "${RELEASE_TAG:-}" =~ ^v[0-9]+\.[0-9]+\.[0-9]+$ ]] || fail "Informe uma tag no formato vX.Y.Z"
        [[ "${IMAGE_REF:-}" =~ ^ghcr\.io/guga2111/oriens-api@sha256:[a-f0-9]{64}$ ]] || fail "Informe o digest da API da release"
        [[ -s "${DEPLOY_CONFIG_DIR:?}/docker-compose-prod.yml" && -s "$DEPLOY_CONFIG_DIR/oriens.conf" ]] || fail "Compose ou vhost da tag ausente"
        python3 -B scripts/deploy_release.py verify-spa "${SPA_DIR:?}/oriens-spa-$RELEASE_TAG.tar.gz" "${SPA_SHA256:?}"
        publish_release
        ;;
esac
