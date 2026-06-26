# Betterways55: test runner container da
FROM node:20-alpine

WORKDIR /app

# Betterways55: deps install pannu da
COPY package.json package-lock.json ./
RUN npm install

# Betterways55: playwright browser install pannu da
RUN npx playwright install chromium --with-deps 2>/dev/null || true

# Betterways55: app source copy pannu da
COPY . .

# Betterways55: hardhat compile first, then run all tests da
ENTRYPOINT ["/bin/sh", "-c"]
