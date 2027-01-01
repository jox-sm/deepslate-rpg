# Documentation Index

## Recent implementation notes

- **On-demand worker pool** — queue writes wake five in-process ticks for Mongo games,
  Neon games, likes, fetch batches, and cache warm-up. The pool stops after 20 seconds
  without work; it is not started during server boot. See `documentations/03-DATA_FLOW.md`.
- **Tiny cover previews** — `/api/convertUrl` returns a full image URL and optional
  `tiny_url`; the tiny WebP URL is cached in Redis and stored in `games.tiny_image`.
  Cards show the small image while the full image loads.

- **Play save vault** — saves moved from localStorage to an in-memory zustand vault
  (`stores/game-saves.ts`) + `lib/saveFile.ts`: the PlayScreen **Save** button
  downloads a whole-vault JSON snapshot (`deepslate-saves-*.json`), the scenario
  list imports files back; memory restore on re-entry. See the web `README.md`
  → "Play saving (vault + Save button)".
- **Catalog-game session seeding** — `lib/gameSeed.ts`: the "Play" CTA on
  `/game/[uuid]` seeds a session (uuidv7 sid + `world_seed` = game id +
  `campaign` payload on turn 1). Contract: the AI repo's `REDIS_API.md`
  → "Session Seeding from a Catalog Game" (authoritative cross-repo doc).
- **Docker** — `Dockerfile` here (web, 3-stage) + the AI repo's
  `requirements.txt` / `Dockerfile` / `docker-compose.yml` (runs web :3000 +
  AI server :8000 together; cloud stores stay external).
- **AI server live status** — full API surface tested live (20 passed / 0 failed /
  4 skipped); `/memory/*` endpoints answer 503 with guidance until the Upstash
  Search creds are set in the AI repo (`rpg_ai_server/.env`).

## Overview

This folder contains implementation guides, architecture references, feature notes, issue records, and audit reports for Deepslate Dungeons.

### 📋 Documentations/
How everything is connected and works together.

- **01-ARCHITECTURE.md** - System architecture, data flow diagrams, and component relationships
  - System Architecture Diagram
  - Component Overview (Frontend, Auth, API, Cache, Database layers)
  - Data Flow Patterns (Game Creation, Retrieval, Image Upload)
  - Connection Matrix between components
  - Database Schema and Relationships
  - Caching Strategy
  - Performance Characteristics
  - Scalability Considerations

- **02-AUTHENTICATION.md** - JWT validation and Clerk integration
  - JWT Validation Flow (Clerk `auth()` + `validateJWTMiddleware(request)`)
  - Middleware Integration
  - Token Payload Structure
  - Protected Routes List
  - Clerk Integration Details
  - Convex `requireAuth()`/`requireStaff()` RBAC
  - Error Response Examples (`tryApiRoute` + `classifyError`)
  - Testing Authentication
  - Troubleshooting Guide

- **03-DATA_FLOW.md** - Complete request/response flows
- **04-UI_DESIGN_SYSTEM.md** - Dark fantasy design system, tokens, styling architecture
  - Design Tokens (Stone/Slate + Torchlight palette, typography, effects)
  - CSS Modules + cn() hybrid pattern
  - Component architecture (cards grid, sidebar, primitives)
  - Gradient usage patterns and file locations
  - Game Lifecycle
  - API Request/Response Flows
  - Inter-Service Communication
  - Error Flow Handling
  - State Transitions

---

### 📚 Guides/
Step-by-step implementation guides and how-to documentation.

- **01-JWT_SETUP.md** - Setting up JWT validation
  - Step-by-step setup guide
  - Environment variable configuration
  - JWT validation implementation (`validateJWTMiddleware`)
  - Making authenticated requests from frontend
  - Testing JWT implementation
  - Token payload usage
  - Custom claims handling
  - Monitoring and debugging

- **02-API_IMPLEMENTATION.md** - Creating and maintaining API routes
  - Route structure template
  - Creating new routes (GET, POST, with parameters)
  - Response format standards
  - Caching implementation
  - Idempotency implementation
  - Error handling patterns
  - Database operation safety
  - Logging and monitoring
  - Security best practices
  - Testing API routes

---

### 🔒 Problems/
Security vulnerabilities, performance, and architecture/code-quality audit reports (10 files, `01`–`10`). These are dated snapshots; check current source and each report's status before treating a finding as open. The developer-experience report now notes the newer Vitest setup.

- **01-SECURITY_VULNERABILITIES.md** - Security assessment (critical/high/medium/low matrix, risk summary, action items)
- **02-KNOWN_ISSUES.md** - Performance + data-integrity issues (N+1, cache stampede, dual-DB sync, race conditions)
- **03-SECURITY_AUTH_ISSUES.md** - Auth-layer security gaps
- **04-PERFORMANCE_SCALABILITY_ISSUES.md** - Scalability limits + benchmarks
- **05-UI_UX_DESIGN_ISSUES.md** - UI/UX gaps
- **06-DATA_LAYER_DATABASE_ISSUES.md** - Data-layer/DB issues
- **07-ARCHITECTURE_CODE_QUALITY_ISSUES.md** - Architecture + code-quality issues
- **08-INFRASTRUCTURE_DEPLOYMENT_ISSUES.md** - Infra/deployment issues
- **09-MONITORING_OBSERVABILITY_ISSUES.md** - Monitoring/observability gaps
- **10-DEVELOPER_EXPERIENCE_DOCS_ISSUES.md** - DX + docs issues

---

## Quick Navigation

### "How does X work?"
→ Look in **Documentations/** folder

Example:
- "How does caching work?" → 01-ARCHITECTURE.md (Caching Strategy section)
- "How do users authenticate?" → 02-AUTHENTICATION.md
- "What happens when I create a game?" → 03-DATA_FLOW.md (Game Creation Flow)
- "How is the UI styled?" → 04-UI_DESIGN_SYSTEM.md
- "What gradients are available?" → 04-UI_DESIGN_SYSTEM.md (Gradient Usage Patterns)
- "Where are error pages?" → 04-UI_DESIGN_SYSTEM.md (Error & Notification System)

### "How do I do X?"
→ Look in **Guides/** folder

Example:
- "How do I set up JWT?" → 01-JWT_SETUP.md
- "How do I create an API route?" → 02-API_IMPLEMENTATION.md
- "How do I handle errors?" → 02-API_IMPLEMENTATION.md (Error Handling section)
- "How do I use the hybrid CSS Modules + Tailwind pattern?" → 04-UI_DESIGN_SYSTEM.md (CSS Modules + cn() Pattern)
- "How do I add a new toast notification?" → 04-UI_DESIGN_SYSTEM.md (Sonner Toast System)
- "How do I create a new card component?" → 04-UI_DESIGN_SYSTEM.md (Cards Grid)

### "What could go wrong?"
→ Look in **Problems/** folder

Example:
- "What security issues exist?" → 01-SECURITY_VULNERABILITIES.md
- "What performance problems exist?" → 02-KNOWN_ISSUES.md
- "What are the risks?" → 01-SECURITY_VULNERABILITIES.md (Risk Summary)

---

## Key Concepts

### Architecture
```
Frontend (Next.js 16) 
  ↓ (HTTP REST + JWT)
API Routes (Express-like)
  ↓
Database Layer:
  ├─ PostgreSQL (Neon) - Primary data
  ├─ MongoDB - Extended data
  ├─ Redis - Cache + Queue
  └─ Convex - Real-time
```

### Authentication
```
JWT Token (from Clerk) 
  → Authorization header 
  → Validated by middleware 
  → Payload with userId
```

### Data Storage Strategy
```
PostgreSQL: Game metadata (name, likes, tags)
MongoDB: Game details (characters, maps, items)
Redis: Cache + job queue
Convex: Real-time subscriptions
```

### Request Flow
```
1. Client sends request with JWT
2. Middleware validates JWT
3. API checks cache (Redis)
4. If miss, query databases
5. Return response + backfill cache
6. Inline drains and the on-demand worker pool process queued writes
```

---

## Common Tasks

### Add a new API route
1. Read: 02-API_IMPLEMENTATION.md
2. Follow the Route Structure template
3. Test with: Testing API Routes section

### Fix a security vulnerability
1. Read: 01-SECURITY_VULNERABILITIES.md
2. Find the vulnerability section
3. Follow the Mitigation steps

### Debug a performance issue
1. Read: 02-KNOWN_ISSUES.md
2. Find the matching issue
3. Apply the Solution

### Setup authentication
1. Read: 01-JWT_SETUP.md
2. Follow steps 1-4
3. Test with steps 5-7

---

## File Locations in Project

```
documentations/
├── documentations/
│   ├── 01-ARCHITECTURE.md
│   ├── 02-AUTHENTICATION.md
│   ├── 03-DATA_FLOW.md
│   └── 04-UI_DESIGN_SYSTEM.md
├── guides/
│   ├── 01-JWT_SETUP.md
│   └── 02-API_IMPLEMENTATION.md
├── problems/
│   ├── 01-SECURITY_VULNERABILITIES.md
│   └── 02-KNOWN_ISSUES.md
├── features/
│   └── GamePage/
└── issues/
    └── (numbered issue reports)
```

---

## Related Files in Project Root

- **README.md** - Top-level project readme (fresh knowledge-graph metrics, architecture, data flow)
- **CLAUDE.md** - Agent instructions with anchored project summary
- **posthog-setup-report.md** - PostHog analytics setup report (legacy)
- **AiServerArchitecture.md** - AI server architecture notes (legacy)
- **LOOPS.md** - Development loop notes (legacy)
- **graphify-out/GRAPH_REPORT.md** - Current Graphify report (2,980 nodes / 4,552 edges / 224 communities, 2027-01-01)
- **.agents/skills/project-reference/Skill.md** - Project reference index (this file)

---

## Last Updated

Created: 2026-05-30
Last Review: 2027-01-01

---

## Contributing to Documentation

When adding new documentation:

1. **Documentations/** - Use for explaining how components/systems work together
2. **Guides/** - Use for step-by-step instructions on how to do something
3. **Problems/** - Use for listing issues, vulnerabilities, and fixes

Keep files focused and well-organized with:
- Clear headings (# ## ###)
- Code examples where relevant
- Cross-references to related sections
- Action items / TODOs
