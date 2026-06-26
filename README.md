# Worklo — Blockchain Assignment

Worklo is a PSA (Professional Services Automation) platform for managing projects, tasks, time tracking, and client relationships. This adds a simple on-chain reward feature to the existing codebase using an ERC-20 token minted on a local Hardhat node.

Everything runs locally in Docker. No real funds, no wallets, no risk.

## Quick Start

```bash
# 1. Clone and enter the project
git clone <your-fork-url>
cd blockchain-assignment

# 2. Set up environment variables
cp .env.local.template .env.local
# Fill in your Supabase URL, anon key, and service role key

# 3. Run the database schema
# Supabase dashboard -> SQL Editor -> paste and run supabase/schema.sql

# 4. Start everything with Docker
cd devops
docker compose up
```

This starts:
- **Hardhat node** on `http://localhost:8545` — the contract is deployed automatically
- **Next.js dev server** on `http://localhost:3000`

## Architecture

### Smart Contract (`contracts/WorkloToken.sol`)
- OpenZeppelin ERC-20 with Ownable access control
- Only the contract owner can call `mint(address to, uint256 amount)`
- `REWARD_AMOUNT` is set to 10 WLO (10 * 10^18 wei)
- 1000 WLO minted to the deployer on construction
- Deployed automatically when Docker starts via `scripts/deploy.js`

### API Route (`app/api/tasks/[taskId]/reward/route.js`)
- `POST /api/tasks/[taskId]/reward` — authenticates, validates task, mints reward
- Follows existing patterns: Zod validation, Supabase auth, RBAC checks
- Guards against double-claiming, unassigned tasks, and incomplete tasks
- Stores transaction hash on the `tasks` table record

### Frontend (`app/projects/[projectId]/page.tsx`)
- Completed tasks show a "Claim Reward" button with a gift icon
- Loading state while the transaction is in flight
- After claiming, shows a badge with the truncated transaction hash
- Uses `apiFetch` from `lib/api-config.ts` for the API call

### Docker Setup (`devops/`)
- `docker-compose.yml` — Hardhat node + Next.js app + test runner
- `app.Dockerfile` — installs npm deps, deploys contract on startup
- `hardhat.Dockerfile` — runs `npx hardhat node`
- `test.Dockerfile` — test runner with all dependencies

## Running Tests

```bash
# Unit & integration tests (Vitest)
docker compose run test npx vitest run

# Smart contract tests (Hardhat)
docker compose run test npx hardhat test

# E2E tests (Playwright)
docker compose run test npx playwright test
```

Or run all at once:
```bash
docker compose --profile test up
```

## Project Structure

```
├── app/
│   ├── api/tasks/[taskId]/
│   │   ├── route.js              # Existing task CRUD (with security fixes)
│   │   └── reward/route.js       # New: reward minting endpoint
│   └── projects/[projectId]/
│       └── page.tsx              # Project detail with reward button
├── contracts/
│   └── WorkloToken.sol           # ERC-20 reward token
├── scripts/
│   └── deploy.js                 # Contract deployment script
├── devops/
│   ├── docker-compose.yml        # Orchestration
│   ├── app.Dockerfile            # Next.js container
│   ├── hardhat.Dockerfile        # Hardhat node container
│   ├── test.Dockerfile           # Test runner container
│   ├── start-app.sh              # App entrypoint
│   └── hardhat-entry.sh          # Node entrypoint
├── supabase/
│   └── schema.sql                # Database schema (with reward_tx_hash)
├── __tests__/
│   └── api/reward.test.ts        # API route integration tests
├── test/
│   └── WorkloToken.test.js       # Hardhat contract tests
├── e2e/
│   └── reward.spec.ts            # Playwright E2E tests
├── hardhat.config.js             # Hardhat configuration
├── vitest.config.mts             # Vitest configuration
└── playwright.config.ts          # Playwright configuration
```

## What Could Be Improved

- Store real Ethereum wallet addresses on user profiles instead of deriving from email
- Add a task reward history table for audit trail
- Move the deploy script to a Docker init container for cleaner startup
- Use environment variable for contract address instead of file-based sharing
- Add error tracking and monitoring for blockchain transaction failures
- Add rate limiting on the reward endpoint
- Add optimistic UI updates on the frontend

## Security Fixes Applied

- Added missing `admin` Supabase client creation in PUT, PATCH, DELETE handlers
- Fixed `getTaskProject()` helper to receive admin client parameter
- All destructive operations guarded by `checkDemoModeForDestructiveAction`
- Private key configurable via environment variable instead of hardcoded
