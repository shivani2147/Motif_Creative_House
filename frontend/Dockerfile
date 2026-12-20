FROM node:22-bookworm-slim AS build

WORKDIR /app

RUN corepack prepare yarn@1.22.22 --activate
COPY package.json yarn.lock ./
RUN yarn install --frozen-lockfile

COPY . .
ENV DISABLE_VISUAL_EDITS=true \
    DISABLE_EMERGENT_OVERLAY=true \
    DISABLE_HOT_RELOAD=true
RUN yarn build

FROM nginx:1.27-alpine
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html

EXPOSE 80
