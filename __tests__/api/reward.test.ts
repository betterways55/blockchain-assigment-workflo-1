// Betterways55: vitest for the reward route da
import { describe, it, expect, vi, beforeEach } from 'vitest';

// Betterways55: mock all deps before the route file loads da
const mockAdminClient = {
  auth: { getUser: vi.fn() },
  from: vi.fn(() => mockAdminClient),
  select: vi.fn(() => mockAdminClient),
  eq: vi.fn(() => mockAdminClient),
  single: vi.fn(),
  update: vi.fn(() => mockAdminClient),
};

const mockSupabaseClient = {};

vi.mock('@/lib/supabase-server', () => ({
  createApiSupabaseClient: vi.fn(() => mockSupabaseClient),
  createAdminSupabaseClient: vi.fn(() => mockAdminClient),
}));

vi.mock('@/lib/api-demo-guard', () => ({
  checkDemoModeForDestructiveAction: vi.fn(() => null),
}));

vi.mock('@/lib/rbac', () => ({
  userHasProjectAccess: vi.fn(() => true),
}));

vi.mock('ethers', () => {
  const mockTx = { hash: '0xmocktxhash1234567890123456789012345678901234567890' };
  const mockReceipt = {
    hash: '0xmocktxhash1234567890123456789012345678901234567890',
    wait: vi.fn(() => Promise.resolve(mockTx)),
  };
  const mockContract = {
    REWARD_AMOUNT: vi.fn(() => BigInt('10000000000000000000')),
    mint: vi.fn(() => Promise.resolve(mockReceipt)),
  };
  return {
    ethers: {
      JsonRpcProvider: vi.fn(() => ({})),
      Wallet: vi.fn(() => ({ address: '0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266' })),
      Contract: vi.fn(() => mockContract),
      id: vi.fn(() => '0x0000000000000000000000000000000000000000000000000000000000000000'),
    },
  };
});

vi.mock('fs', () => ({
  readFileSync: vi.fn(() => '0x5FbDB2315678afecb367f032d93F642f64180aa3'),
}));

// Betterways55: import the route at top-level so vitest processes it da
import { POST } from '@/app/api/tasks/[taskId]/reward/route.js';
import { userHasProjectAccess } from '@/lib/rbac';

function makeRequest() {
  return { headers: new Map() };
}

function makeParams(taskId = '550e8400-e29b-41d4-a716-446655440000') {
  return { params: Promise.resolve({ taskId }) };
}

async function parseResponse(res: Response) {
  const text = await res.text();
  return JSON.parse(text);
}

describe('POST /api/tasks/[taskId]/reward', () => {
  beforeEach(() => {
    // Betterways55: set contract address so route doesn't need fs mock da
    process.env.CONTRACT_ADDRESS = '0x5FbDB2315678afecb367f032d93F642f64180aa3';

    // Betterways55: reset mocks that get modified per-test da
    vi.mocked(userHasProjectAccess).mockReset();
    vi.mocked(userHasProjectAccess).mockResolvedValue(true);
    mockAdminClient.single.mockReset();

    // Betterways55: default happy path mocks da
    mockAdminClient.auth.getUser.mockResolvedValue({ data: { user: { id: 'user-1' } } });
    mockAdminClient.single
      .mockResolvedValueOnce({ data: { id: 'user-1', email: 'admin@test.com' }, error: null })
      .mockResolvedValueOnce({
        data: {
          id: 'task-1', status: 'complete', assigned_to: 'user-2',
          reward_tx_hash: null, project_id: 'proj-1', projects: { id: 'proj-1' },
        },
        error: null,
      })
      .mockResolvedValueOnce({ data: { email: 'recipient@test.com' }, error: null });
  });

  it('should return 400 for invalid task ID', async () => {
    const res = await POST(makeRequest(), makeParams('not-a-uuid'));
    expect(res.status).toBe(400);
    const body = await parseResponse(res);
    expect(body.error).toContain('Invalid');
  });

  it('should return 401 when user is not authenticated', async () => {
    mockAdminClient.auth.getUser.mockResolvedValue({ data: { user: null } });
    const res = await POST(makeRequest(), makeParams());
    expect(res.status).toBe(401);
  });

  it('should return 404 when task does not exist', async () => {
    mockAdminClient.single
      .mockReset()
      .mockResolvedValueOnce({ data: { id: 'user-1' }, error: null })
      .mockResolvedValueOnce({ data: null, error: { message: 'not found' } });
    const res = await POST(makeRequest(), makeParams());
    expect(res.status).toBe(404);
  });

  it('should return 400 when task is not completed', async () => {
    mockAdminClient.single
      .mockReset()
      .mockResolvedValueOnce({ data: { id: 'user-1' }, error: null })
      .mockResolvedValueOnce({ data: { id: 'task-1', status: 'todo', assigned_to: 'user-2', reward_tx_hash: null, projects: {} }, error: null });
    const res = await POST(makeRequest(), makeParams());
    expect(res.status).toBe(400);
    expect((await parseResponse(res)).error).toContain('completed');
  });

  it('should return 400 when reward already claimed', async () => {
    mockAdminClient.single
      .mockReset()
      .mockResolvedValueOnce({ data: { id: 'user-1' }, error: null })
      .mockResolvedValueOnce({ data: { id: 'task-1', status: 'complete', assigned_to: 'user-2', reward_tx_hash: '0xalready', projects: {} }, error: null });
    const res = await POST(makeRequest(), makeParams());
    expect(res.status).toBe(400);
    expect((await parseResponse(res)).error).toContain('already');
  });

  it('should return 400 when task has no assignee', async () => {
    mockAdminClient.single
      .mockReset()
      .mockResolvedValueOnce({ data: { id: 'user-1' }, error: null })
      .mockResolvedValueOnce({ data: { id: 'task-1', status: 'complete', assigned_to: null, reward_tx_hash: null, projects: {} }, error: null });
    const res = await POST(makeRequest(), makeParams());
    expect(res.status).toBe(400);
    expect((await parseResponse(res)).error).toContain('assignee');
  });

  it('should return 403 when user lacks project access', async () => {
    vi.mocked(userHasProjectAccess).mockReset();
    vi.mocked(userHasProjectAccess).mockResolvedValue(false);
    const res = await POST(makeRequest(), makeParams());
    expect(res.status).toBe(403);
  });

  it('should mint and return tx hash on success', async () => {
    const res = await POST(makeRequest(), makeParams());
    expect(res.status).toBe(200);
    const body = await parseResponse(res);
    expect(body.success).toBe(true);
    expect(body.txHash).toBeTruthy();
    expect(body.token).toBe('WLO');
  });

  it('should handle demo mode block', async () => {
    const { checkDemoModeForDestructiveAction } = await import('@/lib/api-demo-guard');
    vi.mocked(checkDemoModeForDestructiveAction).mockReturnValue(
      new Response(JSON.stringify({ error: 'Demo mode' }), { status: 403 }),
    );
    const res = await POST(makeRequest(), makeParams());
    expect(res.status).toBe(403);
  });
});
