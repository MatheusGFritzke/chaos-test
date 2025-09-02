FROM node:18-alpine

WORKDIR /app

# Install dependencies
COPY package*.json ./
RUN npm install --omit=dev

# Copy source code
COPY src/ ./src/

# Create non-root user (but keep in docker group for docker socket access)
RUN addgroup -g 1001 -S nodejs
RUN adduser -S chaos -u 1001 -G nodejs
USER chaos

EXPOSE 8080

CMD ["npm", "start"]
