# Terraform Plan Explainer - Implementation Plan

## Context

Hackathon project: a Next.js web app where users paste `terraform plan` output and AI instantly explains what will change, highlights risks (data loss, security exposure, service disruption), and gives actionable recommendations. The "wow moment" is clicking an example dangerous plan and seeing color-coded risk analysis stream in real-time.

## Architecture

Single-page app. No auth, no database. One API route for streaming AI analysis.

```
User pastes plan -> POST /api/analyze -> Rate limit check -> ANSI strip -> Sanitize PII/secrets
  -> Pre-parse (regex/JSON) -> Claude Haiku 4.5 (streaming via Edge Runtime) -> SSE back to client
```

**Pre-parsing** extracts resource counts and types instantly (summary card renders before AI responds). AI provides the deep analysis via streaming markdown.

**Edge Runtime** on the `/api/analyze` route avoids Vercel's serverless execution timeouts (10s Hobby / 60s Pro). Edge functions support long-lived streaming responses needed for 20-30s Claude analysis of large plans.

## File Structure

```
02-p/
├── README.md
├── package.json
├── next.config.ts
├── tailwind.config.ts
├── .env.local                     # ANTHROPIC_API_KEY, UPSTASH_REDIS_REST_URL, UPSTASH_REDIS_REST_TOKEN
├── .env.example                   # documented env vars (no secrets)
├── .gitignore
├── .dockerignore
├── Dockerfile                     # multi-stage, non-root, production build
├── docker-compose.yml             # app + redis for rate limiting
├── .github/
│   └── workflows/
│       └── ci.yml                 # lint, type-check, test, docker/trivy, deploy to Vercel
├── src/
│   ├── app/
│   │   ├── layout.tsx             # root layout, fonts, metadata
│   │   ├── page.tsx               # landing page (server component)
│   │   ├── globals.css
│   │   └── api/analyze/route.ts   # POST - streaming AI endpoint (Edge Runtime)
│   ├── components/
│   │   ├── ui/                    # shadcn primitives
│   │   ├── hero-section.tsx       # server: title + subtitle
│   │   ├── plan-analyzer.tsx      # client: parent state manager
│   │   ├── plan-input.tsx         # client: textarea + file upload + submit
│   │   ├── example-plans.tsx      # client: example plan buttons
│   │   ├── analysis-results.tsx   # client: streaming results renderer
│   │   ├── summary-card.tsx       # create/update/destroy counts
│   │   ├── risk-alert.tsx         # color-coded risk banner
│   │   ├── resource-list.tsx      # accordion of resource changes
│   │   └── resource-card.tsx      # single resource explanation
│   ├── lib/
│   │   ├── anthropic.ts           # Anthropic client singleton
│   │   ├── parse-plan.ts          # regex pre-parser for plan metadata (handles both text + JSON)
│   │   ├── sanitize.ts            # strip ANSI codes, mask IPs, AWS account IDs, secrets
│   │   ├── rate-limit.ts          # Upstash-based IP rate limiter
│   │   ├── system-prompt.ts       # Claude system prompt
│   │   └── types.ts               # shared TypeScript types
│   ├── data/
│   │   └── example-plans.ts       # 3 hardcoded plans for demo
│   └── __tests__/
│       ├── parse-plan.test.ts     # unit: regex/JSON parsing correctness
│       ├── sanitize.test.ts       # unit: PII/secret masking
│       ├── rate-limit.test.ts     # unit: rate limiter logic
│       ├── api-analyze.test.ts    # integration: API route (mocked Anthropic)
│       └── e2e/
│           └── analyze-flow.spec.ts  # e2e: paste plan -> see results (Playwright)
├── jest.config.ts
├── playwright.config.ts
└── Plan.md
```

## Key Design Decisions

| Decision | Choice | Why |
|----------|--------|-----|
| AI model | Claude Haiku 4.5 (`claude-haiku-4-5-20251001`) via `@anthropic-ai/sdk` | Best cost/quality ratio for plan analysis; Haiku is fast + cheap while sufficient for structured TF plan explanation |
| Runtime | Edge Runtime (`export const runtime = 'edge'`) | Avoids Vercel serverless timeout (10s/60s); Edge supports long-lived streaming |
| Streaming | SSE via Route Handler | Server Actions don't support streaming; SSE is native |
| Markdown rendering | `react-markdown` + `remark-gfm` | Renders AI markdown cleanly |
| State | Plain `useState` in `plan-analyzer.tsx` | One page, no complex state needed |
| Pre-parsing | Regex + optional JSON mode | Regex for CLI text; structured parse for `terraform plan -json` output |
| Rate limiting | `@upstash/ratelimit` + `@upstash/redis` | IP-based, 5 req/min; prevents API credit abuse on public URL. Uses HTTP/REST under the hood — standard TCP-based Redis clients do NOT work on Edge Runtime |
| Sanitization | Regex masking before LLM call | Strips ANSI codes, masks IPs, AWS account IDs, high-entropy strings |
| Containerization | Multi-stage Docker + docker-compose | Local dev/testing parity; compose includes Redis for rate limiting |
| CI/CD | GitHub Actions (CI + deploy via Vercel CLI) | Single `ci.yml` workflow: lint + type-check + test + Docker/Trivy on PR; deploy job uses `vercel build` + `vercel deploy --prebuilt` per official Vercel docs — builds in GHA, uploads only artifacts to Vercel |
| Testing | Jest (unit/integration) + Playwright (e2e) | Unit tests for parsing/sanitization logic; e2e for critical user flow |

## Dependencies to Install

**Core:**
- `@anthropic-ai/sdk` - Claude API (Edge-compatible)
- `react-markdown` + `remark-gfm` - render AI markdown output

**Security & Rate Limiting:**
- `@upstash/ratelimit` + `@upstash/redis` - IP-based rate limiting

**Testing:**
- `jest` + `@types/jest` + `ts-jest` - unit/integration tests
- `@playwright/test` - e2e tests

**shadcn/ui components:** Card, Button, Textarea, Alert, Accordion, Badge, Skeleton, Separator

---

## Implementation Steps

### Step 1: Project Scaffolding
- `npx create-next-app@latest` (App Router, TypeScript, Tailwind, src dir)
- `npx shadcn@latest init` + add components
- Install `@anthropic-ai/sdk`, `react-markdown`, `remark-gfm`
- Install `@upstash/ratelimit`, `@upstash/redis`
- Create `.env.local` with `ANTHROPIC_API_KEY`, Upstash credentials
- Create `.env.example` documenting all required env vars
- Create `README.md` (see README.md Content section below)

### Step 2: Lib Utilities
- `src/lib/types.ts` - interfaces for PlanMetadata, ResourceChange, AnalysisEvent
- `src/lib/sanitize.ts` - ANSI stripping + PII/secret masking (see Sanitization section)
- `src/lib/parse-plan.ts` - regex parser + JSON parser: extracts resource addresses, actions, summary counts
- `src/lib/rate-limit.ts` - Upstash rate limiter wrapper (5 req/min per IP)
- `src/lib/system-prompt.ts` - system prompt with structured markdown output format + risk rules
- `src/lib/anthropic.ts` - client singleton

### Step 3: API Route (Edge Runtime)
- `src/app/api/analyze/route.ts`
- `export const runtime = 'edge';` at top of file
- POST handler: rate limit check -> validate input -> sanitize -> pre-parse -> stream Claude Haiku 4.5 response as SSE
- First SSE event = pre-parsed metadata (instant summary)
- Subsequent events = AI text chunks
- Error handling: missing API key (500), empty input (400), rate limit exceeded (429), API timeout (504)

### Step 4: Landing Page + Input
- `src/app/layout.tsx` - metadata, Inter font
- `src/app/page.tsx` - hero + plan-analyzer wrapper
- `src/components/hero-section.tsx` - "Terraform Plan Explainer" title
- `src/components/plan-input.tsx` - monospace textarea, file upload, Cmd+Enter submit
- `src/components/example-plans.tsx` - 3 clickable example buttons

### Step 5: Example Plans Data
- `src/data/example-plans.ts` with 3 realistic plans:
  1. "Simple EC2 + S3" (safe, 2 creates)
  2. "Security Group Changes" (warning, SG opens 0.0.0.0/0)
  3. "Dangerous RDS Destroy" (critical, DB destroy without snapshot) -- demo showstopper

### Step 6: Results Display (the wow moment)
- `src/components/plan-analyzer.tsx` - client wrapper managing all state
- `src/components/analysis-results.tsx` - consumes SSE stream, renders markdown progressively
- `src/components/summary-card.tsx` - green/yellow/red stat boxes
- `src/components/risk-alert.tsx` - severity-colored alert using shadcn Alert
- `src/components/resource-list.tsx` + `resource-card.tsx` - accordion with badges

### Step 7: Tests
- `jest.config.ts` + `playwright.config.ts` setup
- **Unit tests:**
  - `sanitize.test.ts` - ANSI stripping, IP masking, account ID masking, secret detection
  - `parse-plan.test.ts` - CLI text parsing, JSON parsing, edge cases (empty plan, malformed input)
  - `rate-limit.test.ts` - allows under limit, blocks over limit
- **Integration tests:**
  - `api-analyze.test.ts` - mock Anthropic SDK, verify SSE stream format, error responses, sanitization applied
- **E2E tests (Playwright):**
  - `analyze-flow.spec.ts` - load page -> click example plan -> verify summary card + risk alert + resource list renders

### Step 8: Docker
- `Dockerfile` - multi-stage build (see Docker section below)
- `docker-compose.yml` - app + Redis services
- `.dockerignore` - exclude node_modules, .git, .env.local, .next

### Step 9: GitHub Actions CI/CD
- `.github/workflows/ci.yml` - single workflow with CI jobs (lint, test, docker/trivy) + deploy job via Vercel CLI
- Setup: `vercel link` locally to generate `.vercel/project.json`, extract `orgId` + `projectId` for GitHub secrets
- Required GitHub secrets: `VERCEL_TOKEN`, `VERCEL_ORG_ID`, `VERCEL_PROJECT_ID`

### Step 10: Polish
- Empty state: "Paste a Terraform plan above or try an example"
- Loading skeleton while streaming
- Error banner with retry
- Mobile responsive
- Terraform purple accent color
- Keyboard shortcut: Cmd+Enter to analyze

### Step 11: Deploy
- Run `vercel link` locally to generate `.vercel/project.json`
- Add GitHub secrets: `VERCEL_TOKEN`, `VERCEL_ORG_ID`, `VERCEL_PROJECT_ID`, `ANTHROPIC_API_KEY`
- Set Vercel project env vars: `ANTHROPIC_API_KEY`, `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN`
- Push to main — GHA runs CI checks then deploys to Vercel production via CLI
- PRs get preview deployments after CI passes

---

## Sanitization Pipeline (`src/lib/sanitize.ts`)

Runs server-side before sending plan text to Claude:

```
Raw input -> stripAnsiCodes() -> maskAwsAccountIds() -> maskIpAddresses() -> maskHighEntropyStrings() -> sanitized output
```

**ANSI stripping:** Remove all escape sequences (`\x1b\[[0-9;]*m` and similar) so plans copied directly from colored terminal output parse correctly.

**Masking rules:**
- IPv4 addresses: `\b\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3}\b` -> `[MASKED-IP]`
- AWS Account IDs: `\b\d{12}\b` (standalone 12-digit numbers) -> `[MASKED-ACCOUNT-ID]`
- High-entropy strings: strings 20+ chars with mixed case + digits that look like secrets/tokens -> `[MASKED-SECRET]`
- ARNs: mask account ID portion within ARN patterns, supporting all AWS partitions: `arn:aws:...`, `arn:aws-cn:...` (China), `arn:aws-us-gov:...` (GovCloud). Regex pattern: `arn:aws[a-zA-Z-]*:`

Sanitization preserves resource names, types, and attribute keys — only values get masked. The AI can still analyze the plan structure accurately.

---

## Rate Limiting (`src/lib/rate-limit.ts`)

IP-based rate limiting using Upstash Redis (works on Edge Runtime):

- **Limit:** 5 requests per minute per IP
- **Implementation:** `@upstash/ratelimit` with sliding window algorithm
- **IP extraction:** `req.headers.get('x-forwarded-for')` (Vercel provides this) or fallback to `req.ip`
- **On limit exceeded:** Return `429 Too Many Requests` with `Retry-After` header and user-friendly JSON error
- **Local dev fallback:** If Upstash env vars not set, skip rate limiting (log warning)

---

## Docker

### Dockerfile (multi-stage, security-hardened)

```dockerfile
# Stage 1: Dependencies
FROM node:20-alpine AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --only=production

# Stage 2: Build
FROM node:20-alpine AS builder
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .
ENV NEXT_TELEMETRY_DISABLED=1
RUN npm run build

# Stage 3: Production
FROM node:20-alpine AS runner
WORKDIR /app

ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1

# Non-root user for security
RUN addgroup --system --gid 1001 nodejs && \
    adduser --system --uid 1001 nextjs

# Copy only what's needed
COPY --from=builder /app/public ./public
COPY --from=builder --chown=nextjs:nodejs /app/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/.next/static ./.next/static

USER nextjs
EXPOSE 3000
ENV PORT=3000
ENV HOSTNAME="0.0.0.0"

# Healthcheck
HEALTHCHECK --interval=30s --timeout=3s --start-period=10s --retries=3 \
  CMD wget --no-verbose --tries=1 --spider http://localhost:3000/ || exit 1

CMD ["node", "server.js"]
```

**Security practices applied:**
- Multi-stage build — final image has no build tools, source code, or dev dependencies
- `node:20-alpine` — minimal base image, smaller attack surface
- Non-root user (`nextjs:nodejs` with UID/GID 1001)
- Next.js standalone output mode (configured in `next.config.ts`: `output: 'standalone'`)
- No `npm` in final stage — only the Node.js runtime
- Healthcheck for container orchestration
- `NEXT_TELEMETRY_DISABLED=1` — no telemetry data leaving the container

### docker-compose.yml

```yaml
services:
  app:
    build:
      context: .
      dockerfile: Dockerfile
    ports:
      - "3000:3000"
    environment:
      - ANTHROPIC_API_KEY=${ANTHROPIC_API_KEY}
      - UPSTASH_REDIS_REST_URL=http://redis:8079
      - UPSTASH_REDIS_REST_TOKEN=${UPSTASH_REDIS_REST_TOKEN:-local-dev-token}
    depends_on:
      redis:
        condition: service_healthy
    restart: unless-stopped
    read_only: true
    tmpfs:
      - /tmp
    security_opt:
      - no-new-privileges:true

  redis:
    image: redis:7-alpine
    ports:
      - "6379:6379"
    volumes:
      - redis-data:/data
    healthcheck:
      test: ["CMD", "redis-cli", "ping"]
      interval: 10s
      timeout: 3s
      retries: 3
    restart: unless-stopped
    read_only: true
    security_opt:
      - no-new-privileges:true

volumes:
  redis-data:
```

**Security practices applied:**
- `read_only: true` — immutable root filesystem
- `no-new-privileges` — prevents privilege escalation
- `tmpfs` for `/tmp` — writable temp area without persisting to disk
- `depends_on` with healthcheck — app waits for Redis readiness
- Redis 7 Alpine — minimal image
- Named volume for Redis persistence

**Note:** For local dev with docker-compose, the rate limiter should detect local Redis and work directly (or gracefully skip if Upstash SDK can't talk to plain Redis — in that case, rate limiting is disabled locally with a log warning, which is fine for dev/testing).

### .dockerignore

```
node_modules
.next
.git
.github
.env.local
*.md
```

---

## GitHub Actions CI/CD

Single workflow file handles everything: CI checks run in parallel, then deploy job runs after all checks pass.

### Setup (one-time, local)

```bash
npm i -g vercel
vercel login
vercel link                    # creates .vercel/project.json
# Extract orgId and projectId from .vercel/project.json -> add as GitHub secrets
```

**Required GitHub Secrets:**
- `VERCEL_TOKEN` — personal access token from Vercel account settings
- `VERCEL_ORG_ID` — from `.vercel/project.json` after `vercel link`
- `VERCEL_PROJECT_ID` — from `.vercel/project.json` after `vercel link`
- `ANTHROPIC_API_KEY` — for e2e tests

**Vercel Environment Variables** (set in Vercel project settings):
- `ANTHROPIC_API_KEY`, `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN`

### `.github/workflows/ci.yml`

```yaml
name: CI/CD

on:
  push:
    branches: [main]
  pull_request:
    branches: [main]

permissions:
  contents: read

env:
  VERCEL_ORG_ID: ${{ secrets.VERCEL_ORG_ID }}
  VERCEL_PROJECT_ID: ${{ secrets.VERCEL_PROJECT_ID }}

jobs:
  lint-typecheck:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: 20
          cache: npm
      - run: npm ci
      - run: npx tsc --noEmit
      - run: npx next lint

  unit-tests:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: 20
          cache: npm
      - run: npm ci
      - run: npm test -- --coverage
      - uses: actions/upload-artifact@v4
        with:
          name: coverage
          path: coverage/

  e2e-tests:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: 20
          cache: npm
      - run: npm ci
      - run: npx playwright install --with-deps chromium
      - run: npx playwright test
        env:
          ANTHROPIC_API_KEY: ${{ secrets.ANTHROPIC_API_KEY }}
      - uses: actions/upload-artifact@v4
        if: failure()
        with:
          name: playwright-report
          path: playwright-report/

  docker-build:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - run: docker build -t tf-plan-explainer:test .
      - name: Trivy vulnerability scan
        uses: aquasecurity/trivy-action@master
        with:
          image-ref: tf-plan-explainer:test
          format: table
          exit-code: 1
          severity: CRITICAL,HIGH

  deploy-preview:
    if: github.event_name == 'pull_request'
    needs: [lint-typecheck, unit-tests, e2e-tests, docker-build]
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - name: Install Vercel CLI
        run: npm install --global vercel@latest
      - name: Pull Vercel Environment Information
        run: vercel pull --yes --environment=preview --token=${{ secrets.VERCEL_TOKEN }}
      - name: Build Project Artifacts
        run: vercel build --token=${{ secrets.VERCEL_TOKEN }}
      - name: Deploy to Vercel (Preview)
        run: vercel deploy --prebuilt --token=${{ secrets.VERCEL_TOKEN }}

  deploy-production:
    if: github.event_name == 'push' && github.ref == 'refs/heads/main'
    needs: [lint-typecheck, unit-tests, e2e-tests, docker-build]
    runs-on: ubuntu-latest
    environment: production
    steps:
      - uses: actions/checkout@v4
      - name: Install Vercel CLI
        run: npm install --global vercel@latest
      - name: Pull Vercel Environment Information
        run: vercel pull --yes --environment=production --token=${{ secrets.VERCEL_TOKEN }}
      - name: Build Project Artifacts
        run: vercel build --prod --token=${{ secrets.VERCEL_TOKEN }}
      - name: Deploy to Vercel (Production)
        run: vercel deploy --prebuilt --prod --token=${{ secrets.VERCEL_TOKEN }}
```

**How it works (per official Vercel docs):**
1. `vercel pull` — fetches environment configuration from Vercel
2. `vercel build` / `vercel build --prod` — builds the project locally in GHA runner, generates `.vercel/output` conforming to Build Output API
3. `vercel deploy --prebuilt` — skips build on Vercel, uploads only the pre-built `.vercel/output` artifacts (source code never leaves GHA)

**Security practices applied:**
- `permissions: contents: read` — principle of least privilege, no write access
- Pinned action versions (`@v4`)
- Trivy container image scan — fails CI on CRITICAL/HIGH CVEs
- All secrets stored via `${{ secrets.* }}` — never hardcoded
- `environment: production` on deploy-production — enables GitHub environment protection rules (manual approval, required reviewers)
- Deploy jobs gated behind `needs:` — only deploy after all CI checks pass
- Build happens in GHA, not on Vercel — source code stays within your CI runner
- Preview deploys only on PRs, production deploys only on main push
- Separate jobs for parallel execution (lint, test, e2e, docker build run concurrently)

---

## Testing Strategy

### Unit Tests (Jest)

**`sanitize.test.ts`:**
- Strips ANSI color codes from terminal output
- Masks IPv4 addresses -> `[MASKED-IP]`
- Masks 12-digit AWS account IDs -> `[MASKED-ACCOUNT-ID]`
- Masks high-entropy strings (secrets/tokens) -> `[MASKED-SECRET]`
- Preserves resource names, types, and structure
- Handles edge cases: empty string, no sensitive data, mixed content

**`parse-plan.test.ts`:**
- Parses `# resource will be created/destroyed/updated` lines correctly
- Extracts summary line `Plan: X to add, Y to change, Z to destroy`
- Handles `terraform plan -json` structured output
- Handles empty plan (`No changes. Infrastructure is up-to-date.`)
- Handles malformed/garbage input without crashing
- Handles plans with ANSI codes already stripped

**`rate-limit.test.ts`:**
- Allows requests under limit (5/min)
- Blocks requests over limit with 429
- Resets after window expires
- Gracefully skips when Upstash not configured (local dev)

### Integration Tests (Jest)

**`api-analyze.test.ts`:**
- Mock `@anthropic-ai/sdk` to return controlled streaming responses
- Verify SSE format: first event is metadata, subsequent events are text chunks, ends with `[DONE]`
- Verify sanitization is applied before AI call (mock verifies no raw IPs in prompt)
- Verify 400 on empty input
- Verify 429 on rate limit exceeded
- Verify 500 on missing API key

### E2E Tests (Playwright)

**`analyze-flow.spec.ts`:**
- Page loads with hero section and empty textarea
- Click "Dangerous RDS Destroy" example -> textarea populates
- Click "Analyze" -> loading skeleton appears
- Results stream in: summary card visible, risk alert shows CRITICAL, resource accordion renders
- Verify risk alert is red for critical plan
- Click "Simple EC2 + S3" -> risk alert is green/safe
- File upload: upload a .txt file -> textarea populates correctly

---

## AI System Prompt Strategy

The system prompt instructs Claude to respond in structured markdown:
1. **Risk Assessment** - CRITICAL/WARNING/LOW/SAFE with explanation
2. **Summary** - resource counts by action type
3. **Resource Changes** - per-resource sections with action, risk badge, plain-English explanation
4. **Recommendations** - 2-3 actionable bullet points

Risk rules baked into prompt:
- CRITICAL: DB/RDS destroys, S3 bucket deletes, IAM broad permissions, 0.0.0.0/0 ingress, VPC/EKS changes
- WARNING: any destroy, SG modifications, public IP assignments, encryption changes
- LOW: tag-only changes, creates with standard config

Note: prompt should mention that some values may be masked (`[MASKED-IP]` etc.) and to analyze based on resource types and attribute keys rather than specific values.

## Pre-Parse Risk Detection (Instant, Before AI)

Regex-based tier-1 risk from resource types:
- CRITICAL: destroy on `aws_db_instance`, `aws_rds_cluster`, `aws_s3_bucket`, `aws_eks_cluster`
- WARNING: any destroy, changes to `aws_security_group`, `aws_iam_*`
- This shows immediately while AI streams the detailed analysis

## Input Format Support

1. **Raw CLI text** (default) — `terraform plan` or `terraform plan -no-color` output. ANSI codes stripped automatically.
2. **JSON format** (detected automatically) — `terraform plan -json` or `terraform show -json` output. Parsed structurally for more accurate metadata extraction. UI hint: "For best results, use `terraform plan -json`"

---

## Verification

1. `docker compose up --build` - app + redis start, accessible at `http://localhost:3000`
2. `npm run dev` - local dev server starts without errors
3. `npm test` - all unit + integration tests pass
4. `npx playwright test` - e2e tests pass
5. Paste example plan text -> click Analyze -> streaming response appears
6. Click each example plan button -> verify different risk levels render correctly
7. Test empty submit -> validation prevents it
8. Test with ANSI-colored terminal output -> renders correctly after stripping
9. Test with `terraform plan -json` output -> parsed structurally
10. Rapid-fire 6+ requests -> 6th request gets 429 rate limit response
11. `npm run build` - no build errors
12. `docker build` + Trivy scan -> no CRITICAL/HIGH CVEs
13. Deploy to Vercel -> verify production works with env vars set

---

## README.md Content

The following should be saved as `README.md` in the project root during Step 1.

```markdown
# Terraform Plan Explainer

AI-powered web app that analyzes `terraform plan` output and provides human-readable explanations with color-coded risk assessments. Paste your plan, get instant insights on what will change, what's dangerous, and what to do about it.

**Live demo:** [tf-plan-explainer.vercel.app](https://tf-plan-explainer.vercel.app) _(update after deploy)_

## Features

- **Instant risk analysis** — CRITICAL / WARNING / LOW / SAFE classification
- **Streaming AI response** — see results appear in real-time via SSE
- **Pre-parsed summary** — resource counts render immediately before AI responds
- **Multiple input formats** — raw CLI text, `terraform plan -json`, file upload
- **ANSI stripping** — handles colored terminal output automatically
- **Data sanitization** — IPs, AWS account IDs, and secrets are masked before sending to AI
- **Rate limiting** — IP-based, 5 req/min via Upstash Redis
- **Example plans** — click to try safe, warning, and critical scenarios

## Tech Stack

- **Frontend:** Next.js 15 (App Router), TypeScript, Tailwind CSS, shadcn/ui
- **AI:** Claude Haiku 4.5 via `@anthropic-ai/sdk`
- **Rate Limiting:** `@upstash/ratelimit` + `@upstash/redis`
- **Deploy:** Vercel (via GitHub Actions CI/CD)
- **Containers:** Docker + docker-compose (optional local setup)

## Quick Start

### Prerequisites

- Node.js 20+
- An [Anthropic API key](https://console.anthropic.com/)
- _(Optional)_ [Upstash Redis](https://upstash.com/) account for rate limiting
- _(Optional)_ Docker + Docker Compose

### Local Development

```bash
# Clone and install
git clone <repo-url> && cd 02-p
npm install

# Configure environment
cp .env.example .env.local
# Edit .env.local — set ANTHROPIC_API_KEY (required)
# UPSTASH_REDIS_REST_URL and UPSTASH_REDIS_REST_TOKEN are optional for local dev

# Start dev server
npm run dev
# Open http://localhost:3000
```

### Environment Variables

| Variable | Required | Description |
|----------|----------|-------------|
| `ANTHROPIC_API_KEY` | Yes | Claude API key from Anthropic console |
| `UPSTASH_REDIS_REST_URL` | No | Upstash Redis REST URL for rate limiting |
| `UPSTASH_REDIS_REST_TOKEN` | No | Upstash Redis REST token |

> Rate limiting is skipped when Upstash variables are not set (a warning is logged).

## Build

```bash
# Production build
npm run build

# Start production server
npm start
```

## Docker

```bash
# Build and run with docker-compose (includes Redis for rate limiting)
docker compose up --build

# Or build standalone image
docker build -t tf-plan-explainer .
docker run -p 3000:3000 -e ANTHROPIC_API_KEY=your-key tf-plan-explainer
```

The Docker image uses:
- Multi-stage build (deps → build → production)
- `node:20-alpine` base
- Non-root user
- Next.js standalone output
- Healthcheck endpoint

## Testing

```bash
# Unit + integration tests
npm test

# Unit tests with coverage
npm test -- --coverage

# E2E tests (requires Playwright browsers)
npx playwright install --with-deps chromium
npx playwright test

# E2E with visible browser
npx playwright test --headed
```

### Test Coverage

| Suite | Tool | What it tests |
|-------|------|---------------|
| `sanitize.test.ts` | Jest | ANSI stripping, IP/account ID/secret masking |
| `parse-plan.test.ts` | Jest | CLI text parsing, JSON parsing, edge cases |
| `rate-limit.test.ts` | Jest | Rate limiter allows/blocks/skips correctly |
| `api-analyze.test.ts` | Jest | API route SSE format, error responses, sanitization |
| `analyze-flow.spec.ts` | Playwright | Full user flow: paste plan → see streamed results |

## CI/CD

GitHub Actions workflow (`.github/workflows/ci.yml`) runs on every push/PR to `main`:

1. **Parallel CI jobs:** lint + type-check, unit tests, e2e tests, Docker build + Trivy scan
2. **Deploy jobs** (gated behind CI): preview deploy on PRs, production deploy on main push
3. Deployment uses Vercel CLI: `vercel pull` → `vercel build` → `vercel deploy --prebuilt`

### Required GitHub Secrets

| Secret | Description |
|--------|-------------|
| `VERCEL_TOKEN` | Vercel personal access token |
| `VERCEL_ORG_ID` | From `.vercel/project.json` after `vercel link` |
| `VERCEL_PROJECT_ID` | From `.vercel/project.json` after `vercel link` |
| `ANTHROPIC_API_KEY` | For e2e tests in CI |

## Usage

1. Open the app in your browser
2. Paste your `terraform plan` output into the text area (or upload a `.txt` file)
3. Click **Analyze** (or press `Cmd+Enter`)
4. See instant summary counts, followed by streaming AI analysis with risk ratings

**Tip:** Use `terraform plan -json` for more accurate parsing. Try the built-in example plans to see different risk levels.

## License

MIT
```
