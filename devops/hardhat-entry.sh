#!/bin/sh
# Betterways55: start the hardhat node da
set -e

echo "Starting Hardhat node on port 8545..."

# Betterways55: run hardhat node in foreground, app container will deploy da
exec npx hardhat node --hostname 0.0.0.0
