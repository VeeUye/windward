# Development Rules: Run Readiness Feature

This document consolidates all development rules, testing methodology, and security requirements for the run readiness feature.

## Test-Driven Development Methodology

This project follows Strict Behavioral TDD with the following constraints:

### Red-Green-Refactor Strictness

- Write complete Vitest test suite for a module first
- Verify tests fail (Red phase)
- Write implementation to make tests pass (Green phase)
- Refactor while keeping tests green
- Use React Testing Library (RTL) for UI component testing

### Behavioral over Implementation

- Test only public contracts defined in the design document
- Test what the system does (inputs and outputs), not how it does it
- Do not test internal methods or private state
- Focus on observable behavior from the component interface

### Aggressive Edge Cases

Standard happy-path tests are insufficient. For every function, tests must cover:

- Boundary values (e.g., RPE 0, 11, decimals, exactly 7 days, exactly 3 drift events)
- Null/undefined handling for all optional parameters
- Expected state drift (missing network, IndexedDB quota exceeded, Sentry unavailable)
- Concurrent operations (multiple workouts logged simultaneously)
- Time boundary conditions (lockout expiring exactly at 48 hours)

### No Implementation Leaks

- Do not mock internal implementation details
- Only mock external boundaries: Cloud Sync API, Sentry SDK, system time
- Use real IndexedDB (or in-memory implementation) for tests
- Mock network conditions, not internal business logic

## Frontend Security Rules

### Input Validation and Sanitization

- [ ] All user input (RPE values, workout types) validated before use
- [ ] No unsanitized data rendered as HTML (no `dangerouslySetInnerHTML` with user data)
- [ ] URLs validated before use in links or redirects; reject `javascript:` and unsafe `data:`
- [ ] No `eval()`, `new Function()`, or dynamic script execution with user input

### Secrets and Authentication

- [ ] No secrets in source code or committed env files
- [ ] No secrets in client-exposed config (`NEXT_PUBLIC_*`, `VITE_*`)
- [ ] Tokens stored in memory or HttpOnly cookies (not localStorage for sensitive data)
- [ ] Exception: Offline-first PWA sync queues may require secure token storage in IndexedDB, provided strict CSP is enforced
- [ ] Tokens sent in `Authorization` header, never in query params
- [ ] Cookies use `Secure`, `SameSite=Strict/Lax`, and `HttpOnly` for auth

### Data Protection

- [ ] No logging of tokens, passwords, or PII to Sentry or analytics
- [ ] Sensitive data cleared on logout
- [ ] No PII in query params (leak via Referer, history, logs)
- [ ] User IDs anonymized or hashed in Sentry events where appropriate

### Network Security

- [ ] All API calls over HTTPS only
- [ ] CSRF protection for state-changing requests with cookie-based auth
- [ ] CORS not disabled for convenience
- [ ] Certificate validation enabled in production

### Dependencies

- [ ] Lockfiles committed (package-lock.json, yarn.lock)
- [ ] CI uses frozen installs (`npm ci` or equivalent)
- [ ] `npm audit` run regularly; high/critical issues fixed or explicitly accepted

#### Dependency Vetting Protocol

Before installing any new dependency, follow this protocol to minimize supply chain attacks:

1. **Search & Verify**: Check package reputation on [npm-advisor](https://npm-advisor.com/) or [Socket.dev](https://socket.dev/)
   - Review package score, maintenance status, and security alerts
   - Check download statistics and community adoption
   - Verify package has active maintainers

2. **No Typosquatting**: Double-check spelling against official documentation
   - Example: `lodash` (correct) vs `lowdash` (typosquat)
   - Verify package name matches official repository
   - Check npm page for official links

3. **Audit First**: Test security impact before full installation
   ```bash
   npm install [package] --package-lock-only
   npm audit
   ```
   - Review audit results for vulnerabilities
   - Check transitive dependencies for issues
   - Only proceed if audit is clean or risks are acceptable

4. **Prefer Native APIs**: Reduce attack surface by using built-in functionality
   - Use native `fetch` instead of `axios` or `node-fetch`
   - Use native `crypto` instead of small crypto utilities
   - Use native `URL` and `URLSearchParams` instead of query string libraries
   - Evaluate if the dependency is truly necessary

5. **Minimal Dependencies**: Question every addition
   - Can this be implemented in-house with minimal code?
   - Does this package do one thing well, or is it bloated?
   - What is the total size of the package and its dependencies?

### Framework-Specific (Next.js)

- [ ] Secrets only in Server Components, Route Handlers, or server-side env
- [ ] Client components use only `NEXT_PUBLIC_*` variables
- [ ] No redirect to user-controlled URLs (open redirect prevention)
- [ ] Server Actions validate all inputs server-side

### Frontend "Never Do" List

- Never put secrets in client-exposed environment variables
- Never render unsanitized user data as HTML
- Never store auth tokens in localStorage when HttpOnly cookies are feasible
- Never send tokens or PII in query params
- Never disable HTTPS, CORS, or certificate checks in production
- Never build redirect URLs from user input
- Never log passwords, tokens, or unredacted PII to analytics or error reporting

## Backend Security Rules

### Input Validation

- [ ] All API inputs validated with schema validation library (Zod, Yup, Joi)
- [ ] Numeric inputs validated for type, range, and format (integers vs floats)
- [ ] String inputs validated for length, format, and allowed characters
- [ ] Enum values validated against allowed set
- [ ] Timestamps validated as valid dates (not in future unless allowed, not too old)
- [ ] Reject requests with unexpected or extra fields (strict schema validation)
- [ ] Array inputs validated for max length (prevent DoS)

### Authentication and Authorization

- [ ] All API routes require authentication (except explicitly public endpoints)
- [ ] User identity verified from session/token, not from request body
- [ ] Users can only access their own data (userId validation on every query)
- [ ] No privilege escalation vulnerabilities
- [ ] Session tokens validated and not expired
- [ ] API keys rotated regularly and stored in secrets manager

### Database Security

- [ ] Parameterized queries or ORM used exclusively (no SQL injection)
- [ ] Database credentials stored in server-side environment variables only
- [ ] Connection strings never logged or exposed in errors
- [ ] Database user has minimal required permissions
- [ ] Indexes created on frequently queried fields (userId, timestamp)
- [ ] Soft deletes used for sensitive data (audit trail)
- [ ] Database backups encrypted and access-controlled

### Rate Limiting and DoS Protection

- [ ] Rate limiting on all state-changing endpoints (POST, PUT, DELETE)
- [ ] Rate limiting on expensive read operations
- [ ] Per-user rate limits enforced
- [ ] Maximum query range limits (e.g., 90 days max for history queries)
- [ ] Pagination required for large result sets
- [ ] Request size limits enforced
- [ ] Timeout limits on all operations

### Data Integrity

- [ ] Timestamps validated (not in future unless allowed, reasonable past range)
- [ ] Duplicate prevention (unique constraints or application-level checks)
- [ ] Atomic operations for state changes (use transactions)
- [ ] Transaction rollback on partial failures
- [ ] Optimistic locking for concurrent updates
- [ ] Data consistency checks before and after operations

### Error Handling

- [ ] No sensitive data in error responses (no stack traces to client)
- [ ] Generic error messages to client ("Invalid input", "Unauthorized")
- [ ] Detailed errors logged server-side only
- [ ] No database schema details leaked in errors
- [ ] No internal paths or file names in error messages
- [ ] Error codes used for client error handling

### Secrets Management

- [ ] All secrets in environment variables or secrets manager
- [ ] No secrets in source code, comments, or committed files
- [ ] No secrets in logs or error messages
- [ ] Secrets rotated regularly
- [ ] Different secrets for dev/staging/production

### Logging and Monitoring

- [ ] No PII in logs without explicit consent and retention policy
- [ ] User IDs hashed or anonymized in logs where possible
- [ ] Audit trail for sensitive operations (lockout activations, data deletions)
- [ ] Sentry configured with beforeSend to scrub sensitive data
- [ ] Log retention policy defined and enforced

### API Security

- [ ] CORS configured with specific allowed origins (not wildcard `*`)
- [ ] Security headers set (X-Content-Type-Options, X-Frame-Options, CSP, HSTS)
- [ ] Content-Type validation (reject unexpected content types)
- [ ] Request timeout limits enforced
- [ ] HTTPS only in production
- [ ] TLS 1.2+ required

### Backend "Never Do" List

- Never trust client input; always validate server-side
- Never use string concatenation for SQL queries
- Never return detailed error messages to client
- Never log passwords, tokens, or unredacted PII
- Never disable CORS, HTTPS, or certificate checks in production
- Never use user input directly in database queries without validation
- Never expose database schema details in API responses
- Never implement your own crypto
- Never store passwords in plain text

## Code Examples

### RPE Input Validation (Server-Side)

```typescript
import { z } from 'zod';

const WorkoutSchema = z.object({
  intendedIntensity: z.enum(['Low', 'High']),
  actualRPE: z.number().int().min(1).max(10),
  workoutType: z.string().max(50).optional(),
  duration: z.number().positive().max(600).optional() // max 10 hours
});

export async function POST(request: Request) {
  const session = await getServerSession();
  if (!session) {
    return Response.json({ error: 'Unauthorized' }, { status: 401 });
  }
  
  const body = await request.json();
  const validated = WorkoutSchema.safeParse(body);
  
  if (!validated.success) {
    return Response.json({ error: 'Invalid input' }, { status: 400 });
  }
  
  // Use session.user.id, never trust client-provided userId
  const workout = {
    ...validated.data,
    userId: session.user.id
  };
  
  // Continue with drift detection...
}
```

### User Data Isolation

```typescript
// Always filter by authenticated userId
async function getWorkouts(timeWindow: TimeWindow) {
  const session = await getServerSession();
  if (!session) throw new UnauthorizedError();
  
  // CRITICAL: Use session userId, not request userId
  return await db.workouts.findMany({
    where: {
      userId: session.user.id, // From auth, not from request
      timestamp: {
        gte: timeWindow.startDate,
        lte: timeWindow.endDate
      }
    }
  });
}
```

### Sentry Data Scrubbing

```typescript
// Configure Sentry to scrub PII
Sentry.init({
  dsn: process.env.SENTRY_DSN,
  beforeSend(event) {
    // Hash or remove userId
    if (event.user?.id) {
      event.user.id = hashUserId(event.user.id);
    }
    
    // Remove email if present
    if (event.user?.email) {
      delete event.user.email;
    }
    
    // Scrub PII from breadcrumbs
    if (event.breadcrumbs) {
      event.breadcrumbs = event.breadcrumbs.map(crumb => {
        if (crumb.data?.userId) {
          crumb.data.userId = hashUserId(crumb.data.userId);
        }
        return crumb;
      });
    }
    
    return event;
  }
});
```

### Rate Limiting

```typescript
// Option 1: @upstash/ratelimit (Redis-based, recommended for production)
import { Ratelimit } from '@upstash/ratelimit';
import { Redis } from '@upstash/redis';

const ratelimit = new Ratelimit({
  redis: Redis.fromEnv(),
  limiter: Ratelimit.slidingWindow(100, '15 m'), // 100 requests per 15 minutes
  analytics: true,
});

export async function POST(request: Request) {
  const session = await getServerSession();
  if (!session) {
    return Response.json({ error: 'Unauthorized' }, { status: 401 });
  }
  
  const { success, limit, remaining } = await ratelimit.limit(session.user.id);
  
  if (!success) {
    return Response.json(
      { error: 'Too many requests' },
      { 
        status: 429,
        headers: {
          'X-RateLimit-Limit': limit.toString(),
          'X-RateLimit-Remaining': remaining.toString()
        }
      }
    );
  }
  
  // Handle workout logging
}

// Option 2: Next.js Middleware (simpler, in-memory)
import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

const rateLimitMap = new Map<string, { count: number; resetAt: number }>();

export function middleware(request: NextRequest) {
  const userId = request.headers.get('x-user-id'); // From auth
  if (!userId) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  
  const now = Date.now();
  const windowMs = 15 * 60 * 1000; // 15 minutes
  const maxRequests = 100;
  
  const userLimit = rateLimitMap.get(userId);
  
  if (!userLimit || now > userLimit.resetAt) {
    rateLimitMap.set(userId, { count: 1, resetAt: now + windowMs });
    return NextResponse.next();
  }
  
  if (userLimit.count >= maxRequests) {
    return NextResponse.json(
      { error: 'Too many requests' },
      { status: 429 }
    );
  }
  
  userLimit.count++;
  return NextResponse.next();
}

export const config = {
  matcher: '/api/workouts/:path*'
};
```

### IndexedDB Security

```typescript
// Even in IndexedDB, verify userId matches authenticated user
const workout = await idb.get(workoutId);
if (workout.userId !== authenticatedUserId) {
  throw new UnauthorizedError();
}
```

### Background Sync Security

```typescript
// In /api/workouts/sync
export async function POST(request: Request) {
  const session = await getServerSession();
  if (!session) {
    return Response.json({ error: 'Unauthorized' }, { status: 401 });
  }
  
  // Validate sync payload
  const body = await request.json();
  const validated = SyncPayloadSchema.safeParse(body);
  
  if (!validated.success) {
    return Response.json({ error: 'Invalid sync data' }, { status: 400 });
  }
  
  // Ensure all workouts belong to authenticated user
  const workouts = validated.data.workouts;
  const allBelongToUser = workouts.every(w => w.userId === session.user.id);
  
  if (!allBelongToUser) {
    return Response.json({ error: 'Unauthorized' }, { status: 403 });
  }
  
  // Proceed with sync
}
```

## Component Structure and Organization

### Atomic Design Principles

This project follows Atomic Design methodology for component organization:

- **Atoms:** Basic building blocks (buttons, inputs, labels)
- **Molecules:** Simple combinations of atoms (form fields, search bars)
- **Organisms:** Complex UI components (forms, navigation, cards)
- **Templates:** Page-level layouts without real content
- **Pages:** Specific instances of templates with real content

### Component File Structure

Each component must follow this standardized structure:

```
ComponentName/
├── index.tsx              # Main component file
├── styles.module.scss     # Component styles (CSS Modules)
├── index.test.tsx         # Unit and integration tests
├── index.stories.tsx      # Storybook stories
├── test-data.ts           # Mock data for testing
└── helpers.ts             # Component-specific utilities (if necessary)
```

**File Requirements:**

- `index.tsx` - Default export of the component, TypeScript with proper typing
- `styles.module.scss` - SCSS modules for scoped styling
- `index.test.tsx` - Vitest + React Testing Library tests
- `index.stories.tsx` - Storybook stories for component documentation
- `test-data.ts` - Centralized test fixtures and mock data
- `helpers.ts` - Optional, only when component needs isolated utility functions

**Example Structure:**

```
src/components/
├── atoms/
│   ├── Button/
│   │   ├── index.tsx
│   │   ├── styles.module.scss
│   │   ├── index.test.tsx
│   │   ├── index.stories.tsx
│   │   └── test-data.ts
│   └── Input/
├── molecules/
│   └── FormField/
├── organisms/
│   └── WorkoutLogForm/
└── templates/
    └── DashboardLayout/
```

### Component Best Practices

- Keep components small and focused on a single responsibility
- Use TypeScript interfaces for props
- Export types alongside components
- Prefer composition over inheritance
- Use CSS Modules for styling to avoid global namespace pollution
- Co-locate tests and stories with components

## Git Commit Preferences

- **Always use single-line commit messages** (no multi-line commits with bodies)
- Follow Conventional Commits format: `<type>: <description>`
- **Types:**
  - `feat:` - New feature or functionality
  - `fix:` - Bug fix
  - `refactor:` - Code refactoring without changing functionality
  - `style:` - UI/visual changes (CSS, styling, layout, design)
  - `test:` - Adding or updating tests
  - `chore:` - Maintenance tasks, dependencies, config changes
  - `docs:` - Documentation changes
  - `perf:` - Performance improvements
- Keep descriptions concise and descriptive
- Examples:
  - `feat: add drift detection calculator with RPE validation`
  - `fix: correct lockout expiration time calculation`
  - `refactor: simplify bio-failure detection logic`
  - `style: update workout form layout and button colors`
  - `chore: add drift detection spec with requirements and design`
- Avoid verbose commit bodies - keep everything in the single line

## Usage

- Reference this document during all code generation and review
- Use as a checklist before committing code
- Incorporate into PR templates and CI checks
- Update as new security requirements emerge
