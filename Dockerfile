# HNB Partner Hub, inside the kokenstick.com Next.js app.
FROM node:22-alpine AS deps
WORKDIR /app
COPY package.json package-lock.json ./
COPY prisma ./prisma
RUN npm ci

FROM node:22-alpine AS builder
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .
ENV NEXT_TELEMETRY_DISABLED=1
RUN npx prisma generate && npm run build

FROM node:22-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1
RUN addgroup -S nodejs && adduser -S nextjs -G nodejs
COPY --from=builder /app/public ./public
COPY --from=builder /app/.next ./.next
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/package.json ./package.json
COPY --from=builder /app/prisma ./prisma
RUN mkdir -p /data/uploads && chown -R nextjs:nodejs /app /data
USER nextjs
ENV STORAGE_DIR=/data/uploads DATABASE_URL=file:/data/prod.db PORT=3000
EXPOSE 3000
# Apply the schema, then start. For production with Postgres use prisma migrate deploy instead.
CMD ["sh", "-c", "npx prisma db push --skip-generate && npm start"]
