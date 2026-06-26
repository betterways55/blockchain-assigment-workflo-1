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

# Betterways55: copy pre-downloaded solc binary into hardhat cache da
RUN mkdir -p /root/.cache/hardhat-nodejs/compilers/linux-amd64
COPY devops/solc-cache/compilers/linux-amd64/ /root/.cache/hardhat-nodejs/compilers/linux-amd64/

# Betterways55: pre-compile contracts using cached binary da
RUN npx hardhat compile 2>&1

# Betterways55: wrap commands to use --no-compile since artifacts are pre-built da
ENTRYPOINT ["/bin/sh", "-c"]
