# Terraform Plan Explainer

AI-powered terraform plan analysis with instant risk assessment and actionable recommendations. Paste your `terraform plan` output and get color-coded risk analysis streamed in real-time.

## Features

- Real-time streaming AI analysis via Server-Sent Events
- Automatic risk classification (CRITICAL / WARNING / LOW / SAFE)
- PII/secrets sanitization before sending to AI (IPs, AWS account IDs, high-entropy strings)
- Supports both raw CLI output and `terraform plan -json`
- One-click example plans including a dangerous RDS destroy demo
- File upload support (.txt, .json)
- Rate limiting via Upstash Redis (gracefully disabled when not configured)

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Framework | Next.js 15 App Router |
| Language | TypeScript (strict) |
| Styling | Tailwind CSS |
| AI | Anthropic Claude Haiku 4.5 |
| Runtime | Edge Runtime (API route) |
| Rate Limiting | Upstash Redis |
| Deploy | Vercel |
| Container | Docker (multi-stage) |

## Quick Start

```bash
git clone <repo-url>
cd tf-plan-explainer
npm install

# Copy and fill in your env vars
cp .env.example .env.local
# Edit .env.local — at minimum set ANTHROPIC_API_KEY

npm run dev
# Open http://localhost:3000
```

## Environment Variables

| Variable | Required | Description |
|----------|----------|-------------|
| `ANTHROPIC_API_KEY` | Yes | Anthropic API key for Claude Haiku |
| `UPSTASH_REDIS_REST_URL` | No | Upstash Redis URL for rate limiting |
| `UPSTASH_REDIS_REST_TOKEN` | No | Upstash Redis token for rate limiting |

Rate limiting is optional — without Upstash configured, all requests are allowed through.

## Docker

```bash
# Build and run with docker compose (includes Redis)
docker compose up --build

# Standalone docker run (no rate limiting)
docker build -t tf-plan-explainer .
docker run -p 3000:3000 -e ANTHROPIC_API_KEY=your-key tf-plan-explainer
```

## Testing

```bash
# Unit tests
npm test

# Unit tests with coverage
npm test -- --coverage

# E2E tests (requires running dev server or uses webServer config)
npx playwright test

# Run a specific test file
npm test -- src/__tests__/sanitize.test.ts
```

## CI/CD

The GitHub Actions workflow runs on every push/PR to `main`:

| Job | Description |
|-----|-------------|
| `lint-typecheck` | TypeScript type check + Next.js lint |
| `unit-tests` | Jest unit tests with coverage upload |
| `e2e-tests` | Playwright browser tests |
| `docker-build` | Docker image build + Trivy security scan |
| `deploy-preview` | Vercel preview deploy (PRs only) |
| `deploy-production` | Vercel production deploy (main branch) |

Required GitHub secrets:

| Secret | Description |
|--------|-------------|
| `ANTHROPIC_API_KEY` | For E2E tests that call the real API |
| `VERCEL_TOKEN` | Vercel deployment token |
| `VERCEL_ORG_ID` | Vercel organization ID |
| `VERCEL_PROJECT_ID` | Vercel project ID |

## Usage

1. Paste your `terraform plan` output into the textarea, or click one of the example buttons
2. Click **Analyze Plan** or press `Cmd+Enter`
3. Risk level, resource summary, and streaming AI analysis appear instantly
4. The AI explains each resource change in plain English and provides recommendations

## License

MIT
