# Betterways55: next.js dev server container da
FROM node:20-alpine

WORKDIR /app

# Betterways55: npm install is cached by docker layers da
COPY package.json package-lock.json ./
RUN npm install

# Betterways55: copy pre-downloaded solc binary into hardhat cache da
RUN mkdir -p /root/.cache/hardhat-nodejs/compilers/linux-amd64
COPY devops/solc-cache/compilers/linux-amd64/ /root/.cache/hardhat-nodejs/compilers/linux-amd64/

# Betterways55: contracts and config for pre-compile da
COPY contracts/ contracts/
COPY hardhat.config.js scripts/ ./
RUN npx hardhat compile 2>&1 || echo "Compile will retry at runtime"

# Betterways55: entrypoint to start the app after deploy da
COPY devops/start-app.sh /usr/local/bin/
RUN chmod +x /usr/local/bin/start-app.sh

EXPOSE 3000

ENTRYPOINT ["start-app.sh"]
