# Build Stage
FROM node:20-alpine AS builder

WORKDIR /app

RUN apk add --no-cache openssl

# Install dependencies including devDependencies for building
COPY package*.json ./
RUN npm install

# Copy source code
COPY . .

# Generate Prisma client and build TypeScript
RUN npx prisma generate
RUN npm run build

# Production Stage
FROM node:20-alpine AS runner

WORKDIR /app

# Install curl/wget/openssl for health checks and Prisma engine
RUN apk add --no-cache curl wget openssl

ENV NODE_ENV=production

# Copy package files
COPY package*.json ./

# Install production dependencies + tsx for idempotent database seeding
RUN npm install --omit=dev && npm install tsx

# Copy built assets from builder
COPY --from=builder /app/dist ./dist
COPY --from=builder /app/prisma ./prisma

# Generate Prisma client for production
RUN npx prisma generate

# Expose port
EXPOSE 3001

# Push schema, run idempotent seed, then start API server
CMD ["sh", "-c", "npx prisma db push --skip-generate && npx tsx prisma/seed.ts && node dist/server.js"]
