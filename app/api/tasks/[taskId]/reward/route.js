// Betterways55: task reward route da — mint ERC-20 token for completed task
import { NextResponse } from 'next/server';
import { createApiSupabaseClient, createAdminSupabaseClient } from '@/lib/supabase-server';
import { checkDemoModeForDestructiveAction } from '@/lib/api-demo-guard';
import { userHasProjectAccess } from '@/lib/rbac';
import { ethers } from 'ethers';
import fs from 'fs';
import path from 'path';

// Betterways55: this file gets written by the deploy script da
const CONTRACT_ADDRESS_PATH = path.join(process.cwd(), 'devops', 'contract-address.txt');

function getContractAddress() {
  // Betterways55: check env first for testing, then fallback to file da
  if (process.env.CONTRACT_ADDRESS) return process.env.CONTRACT_ADDRESS;
  try {
    return fs.readFileSync(CONTRACT_ADDRESS_PATH, 'utf-8').trim();
  } catch {
    return null;
  }
}

// Betterways55: check if task is in a terminal/completed state da
function isTerminalStatus(status) {
  return status === 'complete' || status === 'done';
}

// Betterways55: validate UUID format da
const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
function isValidUUID(str) {
  return uuidRegex.test(str);
}

export async function POST(request, { params }) {
  const { taskId } = await params;

  if (!isValidUUID(taskId)) {
    return NextResponse.json({ error: 'Invalid task ID format' }, { status: 400 });
  }

  // Betterways55: block in demo mode da
  const blocked = checkDemoModeForDestructiveAction('reward_task');
  if (blocked) return blocked;

  try {
    const supabase = createApiSupabaseClient(request);
    if (!supabase) {
      return NextResponse.json({ error: 'Database connection failed' }, { status: 500 });
    }

    const admin = createAdminSupabaseClient();
    if (!admin) {
      return NextResponse.json({ error: 'Admin database connection failed' }, { status: 500 });
    }

    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    // Betterways55: get the requesting user's profile da
    const { data: userProfile } = await admin
      .from('user_profiles')
      .select('*')
      .eq('id', user.id)
      .single();

    if (!userProfile) {
      return NextResponse.json({ error: 'User profile not found' }, { status: 404 });
    }

    // Betterways55: fetch the task and its project da
    const { data: task, error: taskErr } = await admin
      .from('tasks')
      .select('*, projects!inner(*)')
      .eq('id', taskId)
      .single();

    if (taskErr || !task) {
      return NextResponse.json({ error: 'Task not found' }, { status: 404 });
    }

    // Betterways55: task must be completed to claim reward da
    if (!isTerminalStatus(task.status)) {
      return NextResponse.json(
        { error: 'Task must be completed to claim reward' },
        { status: 400 }
      );
    }

    // Betterways55: check if user has access to the project da
    const hasAccess = await userHasProjectAccess(userProfile, task.project_id, admin);
    if (!hasAccess) {
      return NextResponse.json({ error: 'Access denied' }, { status: 403 });
    }

    // Betterways55: don't allow double claiming da
    if (task.reward_tx_hash) {
      return NextResponse.json(
        { error: 'Reward already claimed', txHash: task.reward_tx_hash },
        { status: 400 }
      );
    }

    // Betterways55: reward goes to the task assignee da
    const rewardRecipientId = task.assigned_to;
    if (!rewardRecipientId) {
      return NextResponse.json(
        { error: 'Task has no assignee to reward' },
        { status: 400 }
      );
    }

    // Betterways55: make sure contract address is available da
    const contractAddress = getContractAddress();
    if (!contractAddress) {
      return NextResponse.json(
        { error: 'Contract not deployed. Start Hardhat node first.' },
        { status: 503 }
      );
    }

    // Betterways55: connect to hardhat and mint the token da
    const RPC_URL = process.env.HARDHAT_RPC_URL || 'http://127.0.0.1:8545';
    const PRIVATE_KEY = process.env.HARDHAT_PRIVATE_KEY || '0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80';

    const provider = new ethers.JsonRpcProvider(RPC_URL);
    const wallet = new ethers.Wallet(PRIVATE_KEY, provider);

    // Betterways55: minimal ABI, only need the functions we call da
    const abi = [
      'function mint(address to, uint256 amount) external',
      'function REWARD_AMOUNT() view returns (uint256)',
      'function balanceOf(address account) view returns (uint256)'
    ];

    const token = new ethers.Contract(contractAddress, abi, wallet);

    // Betterways55: read the reward amount from the contract da
    const rewardAmount = await token.REWARD_AMOUNT();

    // Betterways55: derive an ethereum address from the recipient's email
    // In production you'd store a real wallet address on user profile
    const { data: recipientProfile } = await admin
      .from('user_profiles')
      .select('email')
      .eq('id', rewardRecipientId)
      .single();

    const recipientWallet = recipientProfile?.email
      ? ethers.id(recipientProfile.email).slice(0, 42)
      : ethers.Wallet.createRandom().address;

    // Betterways55: ensure it's a valid 0x-prefixed address da
    const ethAddress = '0x' + recipientWallet.slice(-40);

    // Betterways55: send the mint transaction da
    const tx = await token.mint(ethAddress, rewardAmount);
    const receipt = await tx.wait();

    const txHash = receipt.hash;

    // Betterways55: store the transaction hash on the task record da
    const { error: updateErr } = await admin
      .from('tasks')
      .update({ reward_tx_hash: txHash })
      .eq('id', taskId);

    if (updateErr) {
      // Betterways55: mint succeeded but db update failed — log it da
      console.error('Failed to update reward_tx_hash:', updateErr);
    }

    return NextResponse.json({
      success: true,
      txHash,
      amount: rewardAmount.toString(),
      token: 'WLO',
      recipient: ethAddress,
    });
  } catch (error) {
    console.error('Reward error:', error);
    return NextResponse.json(
      { error: error.message || 'Failed to process reward' },
      { status: 500 }
    );
  }
}
