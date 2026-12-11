FROM node:20-slim
WORKDIR /app
COPY embed-server.mjs package.json package-lock.json ./
RUN npm ci --omit=dev
EXPOSE 3001
CMD ["node", "embed-server.mjs"]
