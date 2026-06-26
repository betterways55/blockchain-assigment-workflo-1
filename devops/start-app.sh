#!/bin/sh
# Betterways55: wait for hardhat node, deploy contract, then start next da

set -e

HARDHAT_HOST="${HARDHAT_RPC_URL:-http://hardhat:8545}"

echo "Waiting for Hardhat node at $HARDHAT_HOST..."

# Betterways55: keep waiting until hardhat node responds da
until wget -qO- "$HARDHAT_HOST" > /dev/null 2>&1; do
  sleep 2
done

echo "Hardhat node is ready. Deploying contract..."

# Betterways55: now deploy the erc-20 token da
npx hardhat run scripts/deploy.js --network localhost

echo "Contract deployed. Starting Next.js dev server..."

exec npm run dev
