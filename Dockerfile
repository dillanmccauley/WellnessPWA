FROM node:22-alpine AS builder
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
RUN npm run build

FROM node:22-alpine
WORKDIR /app
# Copy all node_modules from builder (tsx is a devDep but needed at runtime)
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/dist ./dist
COPY package.json ./
COPY server ./server
ENV NODE_ENV=production
EXPOSE 3001
CMD ["node_modules/.bin/tsx", "server/index.ts"]
