# Étape 1 : Build du frontend
FROM node:20-alpine AS build-frontend
WORKDIR /app/frontend
COPY frontend/package*.json ./
RUN npm install
COPY frontend/ ./
RUN npm run build

# Étape 2 : Build du backend et image finale
FROM node:20-alpine
WORKDIR /app
COPY backend/package*.json ./backend/
WORKDIR /app/backend
RUN npm install --production

# Copie des fichiers backend
COPY backend/ ./

# Copie du build frontend
COPY --from=build-frontend /app/frontend/dist /app/frontend/dist

# Variables d'environnement
ENV PORT=3001
ENV DATA_DIR=/data
EXPOSE 3001

CMD ["node", "index.js"]
