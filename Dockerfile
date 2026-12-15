# 7stories — pinned to Node 22 (Next.js 16 requires >=20.9)
FROM node:22-slim
RUN apt-get update && apt-get install -y --no-install-recommends ffmpeg && apt-get clean
WORKDIR /app

COPY package*.json ./
RUN npm ci

COPY . .

ARG PUBLIC_SITE_URL
ARG NEXT_PUBLIC_GA_ID
RUN npm run build

ENV NODE_ENV=production
EXPOSE 3000
CMD ["npm", "run", "start"]
