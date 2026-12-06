# Storefront + admin SPA, served by Caddy on the same origin as the API.
#
# The build takes the API base as a build arg. `/api` (relative) is correct for
# the one-origin deploy: the browser then calls https://<domain>/api and photos
# resolve to https://<domain>/uploads/… with no CORS and no baked-in hostname.

FROM node:22-bookworm-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
ARG VITE_API_URL=/api
ENV VITE_API_URL=${VITE_API_URL}
RUN npm run build

FROM caddy:2-alpine
COPY Caddyfile /etc/caddy/Caddyfile
COPY --from=build /app/dist /srv
