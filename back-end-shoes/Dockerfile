# ================================
# 1️⃣ BUILD STAGE
# ================================
FROM node:20-alpine AS build

WORKDIR /app
COPY package*.json ./
RUN npm ci --omit=dev
COPY . .
RUN npx prisma generate

# ================================
# 2️⃣ RUN STAGE
# ================================
FROM node:20-alpine AS prod

WORKDIR /app
COPY --from=build /app /app

EXPOSE 5500
ENV NODE_ENV=production

CMD ["npm", "start"]
