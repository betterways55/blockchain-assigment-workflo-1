# Betterways55: hardhat node container da
FROM node:20-alpine

WORKDIR /app

# Betterways55: npm install is cached by docker layers da
COPY package.json package-lock.json ./
RUN npm install

# Betterways55: entrypoint script da
COPY devops/hardhat-entry.sh /usr/local/bin/
RUN chmod +x /usr/local/bin/hardhat-entry.sh

EXPOSE 8545

ENTRYPOINT ["hardhat-entry.sh"]
