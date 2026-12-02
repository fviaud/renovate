# syntax=docker/dockerfile:1

# Images épinglées par tag + digest, tenues à jour par Renovate

# 1. Build : binaire Go statique (sans CGO)
FROM golang:1.27.4-alpine@sha256:70bd7ddea8b6cbe5d6943cde279d6b67feb10cc924fb9100d1d8757c1575b280 AS builder
WORKDIR /src

# Dépendances : couche en cache tant que go.mod / go.sum ne changent pas
COPY go.mod go.sum ./
RUN --mount=type=cache,target=/go/pkg/mod go mod download

COPY . .
RUN --mount=type=cache,target=/go/pkg/mod \
    --mount=type=cache,target=/root/.cache/go-build \
    CGO_ENABLED=0 go build -trimpath -ldflags="-s -w" -o /out/backend .

# 2. Image finale : distroless, sans shell ni gestionnaire de paquets.
# Contient les certificats CA (TLS vers Supabase) et l'utilisateur nonroot.
FROM gcr.io/distroless/static-debian13:nonroot@sha256:8ce6dd87e9823c5b48dcfb2c8604714ccb351ce59607327bcc4957448da279b5
COPY --from=builder /out/backend /backend

ENV PORT=8080
USER nonroot:nonroot
EXPOSE 8080

# /health vérifie aussi la connexion à la base
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD ["/backend", "healthcheck"]

ENTRYPOINT ["/backend"]
