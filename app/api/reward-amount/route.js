import { NextResponse } from 'next/server';
import { ethers } from 'ethers';
import fs from 'fs';
import path from 'path';

const CONTRACT_ADDRESS_PATH = path.join(process.cwd(), 'devops', 'contract-address.txt');

function getContractAddress() {
  if (process.env.CONTRACT_ADDRESS) return process.env.CONTRACT_ADDRESS;
  try {
    return fs.readFileSync(CONTRACT_ADDRESS_PATH, 'utf-8').trim();
  } catch {
    return null;
  }
}

export async function GET() {
  const contractAddress = getContractAddress();
  if (!contractAddress) {
    return NextResponse.json({ error: 'Contract not deployed' }, { status: 503 });
  }

  const RPC_URL = process.env.HARDHAT_RPC_URL || 'http://127.0.0.1:8545';
  const provider = new ethers.JsonRpcProvider(RPC_URL);

  const abi = [
    'function REWARD_AMOUNT() view returns (uint256)',
    'function symbol() view returns (string)',
  ];

  try {
    const token = new ethers.Contract(contractAddress, abi, provider);
    const amount = await token.REWARD_AMOUNT();
    const symbol = await token.symbol();
    return NextResponse.json({ amount: amount.toString(), symbol, decimals: 18 });
  } catch (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
