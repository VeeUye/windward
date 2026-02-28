# Design Document: Run Readiness

## Overview

The Run Readiness feature is a core component of Windward that monitors workout intensity discrepancies to prevent overtraining. The system compares a user's intended workout intensity (Low/High) against their actual perceived exertion (RPE 1-10 scale) to identify drift events. When drift events accumulate into a bio-failure pattern (3+ events in 7 days), the system takes protective action by temporarily restricting high-intensity workouts for 48 hours.

The architecture follows an offline-first PWA approach, storing all workout data locally in IndexedDB and syncing to the cloud when connectivity is available. Sentry integration provides observability, with breadcrumbs for individual drift events and alerts for bio-failure patterns.

## Architecture

### System Components

```mermaid
graph TB
    UI[Workout Logging UI]
    DC[Drift Calculator]
    BFD[Bio-Failure Detector]
    LS[Lockout State Manager]
    IDB[(IndexedDB)]
    BGS[Background Sync Service]
    CLOUD[(Cloud Database)]
    SENTRY[Sentry Monitor]
    
    UI -->|Log Workout| DC
    DC -->|Store Run| IDB
    DC -->|Check Drift| BFD
    BFD -->|Detect Pattern| LS
    BFD -->|Drift Event| SENTRY
    BFD -->|Bio-Failure| SENTRY
    LS -->|Update State| IDB
    IDB -->|Queue Sync| BGS
    BGS -->|Network Available| CLOUD
    LS -->|Check Status| UI
```

### Offline-First Architecture

```mermaid
sequenceDiagram
    participant User
    participant UI
    participant DriftDetector
    participant IndexedDB
    participant BackgroundSync
    participant Cloud
    
    User->>UI: Log Workout
    UI->>DriftDetector: Process Run
    DriftDetector->>IndexedDB: Save Locally
    IndexedDB-->>DriftDetector: Saved
    DriftDetector->>BackgroundSync: Queue for Sync
    
    Note over BackgroundSync: Wait for Network
    
    BackgroundSync->>Cloud: Sync Workout Data
    Cloud-->>BackgroundSync: Sync Complete
    BackgroundSync->>IndexedDB: Mark Synced
```

### Data Flow

1. **Workout Logging**: User logs workout → Drift Calculator processes → IndexedDB stores locally
2. **Drift Detection**: Drift Calculator analyzes intensity → Classifies as drift or normal
3. **Pattern Analysis**: Bio-Failure Detector queries recent runs → Identifies patterns
4. **Lockout Management**: Bio-Failure triggers → Lockout State Manager enforces 48-hour restriction
5. **Cloud Sync**: Background Sync Service monitors network → Syncs queued runs when available
6. **Monitoring**: Sentry receives breadcrumbs (drift) and alerts (bio-failure)

## Components and Interfaces

### 1. Drift Calculator

**Responsibility**: Analyze individual workout runs to detect drift events

**Interface**:
```typescript
interface DriftCalculator {
  analyzeWorkout(run: WorkoutRun): DriftAnalysisResult;
  isDriftEvent(intended: IntendedIntensity, actualRPE: number): boolean;
  calculateDriftMagnitude(intended: IntendedIntensity, actualRPE: number): number;
}

type IntendedIntensity = 'Low' | 'High';

interface DriftAnalysisResult {
  isDrift: boolean;
  magnitude: number;
  threshold: number;
}
```

**Logic**:
- Low intensity threshold: RPE >= 7 indicates drift
- High intensity threshold: RPE >= 9 indicates drift
- Drift magnitude: actualRPE - threshold

### 2. Bio-Failure Detector

**Responsibility**: Identify patterns of drift events indicating overtraining risk

**Interface**:
```typescript
interface BioFailureDetector {
  analyzePattern(userId: string, timeWindow: TimeWindow): BioFailureResult;
  getDriftEvents(userId: string, timeWindow: TimeWindow): DriftEvent[];
}

interface TimeWindow {
  startDate: Date;
  endDate: Date;
}

interface BioFailureResult {
  isBioFailure: boolean;
  driftEventCount: number;
  timeWindow: TimeWindow;
  triggeredAt?: Date;
}
```

**Logic**:
- Query last 7 days of workout runs
- Count drift events in window
- Bio-failure threshold: 3+ drift events
- Return pattern details for monitoring

### 3. Lockout State Manager

**Responsibility**: Enforce 48-hour high-intensity lockout after bio-failure detection

**Interface**:
```typescript
interface LockoutStateManager {
  isHighIntensityLocked(userId: string): Promise<boolean>;
  activateLockout(userId: string, bioFailure: BioFailureResult): Promise<void>;
  getLockoutStatus(userId: string): Promise<LockoutStatus>;
}

interface LockoutStatus {
  isLocked: boolean;
  lockedAt?: Date;
  expiresAt?: Date;
  reason?: string;
}
```

**State Machine**:
```mermaid
stateDiagram-v2
    [*] --> Unlocked
    Unlocked --> Locked: Bio-Failure Detected
    Locked --> Unlocked: 48 Hours Elapsed
    Locked --> Locked: Check Status (Still Locked)
    Unlocked --> Unlocked: Check Status (Still Unlocked)
```

**Logic**:
- On bio-failure: Store lockout timestamp in IndexedDB
- On status check: Compare current time vs (lockout timestamp + 48 hours)
- Lockout expires automatically after 48 hours
- No manual override (safety feature)

### 4. Workout Storage Service

**Responsibility**: Manage offline-first data persistence with cloud synchronization

**Interface**:
```typescript
interface WorkoutStorageService {
  saveWorkout(run: WorkoutRun): Promise<void>;
  getWorkouts(userId: string, timeWindow: TimeWindow): Promise<WorkoutRun[]>;
  queueForSync(run: WorkoutRun): Promise<void>;
  syncToCloud(): Promise<SyncResult>;
}

interface SyncResult {
  syncedCount: number;
  failedCount: number;
  errors: string[];
}
```

**Storage Strategy**:
- Primary storage: IndexedDB (local, offline-capable)
- Secondary storage: Cloud database (synced when online)
- Sync queue: Tracks unsynced runs with retry logic
- Conflict resolution: Last-write-wins based on timestamp

### 5. Sentry Monitor

**Responsibility**: Emit observability events for drift detection and bio-failures

**Interface**:
```typescript
interface SentryMonitor {
  recordDriftBreadcrumb(event: DriftEvent): void;
  alertBioFailure(failure: BioFailureResult, userId: string): void;
  addContext(metadata: Record<string, any>): void;
}

interface DriftEvent {
  workoutId: string;
  userId: string;
  intendedIntensity: IntendedIntensity;
  actualRPE: number;
  driftMagnitude: number;
  timestamp: Date;
}
```

**Monitoring Strategy**:
- Drift events → Sentry breadcrumbs (info level)
- Bio-failures → Sentry exceptions/alerts (error level)
- Context: user ID, workout type, timestamp, drift metrics
- Graceful degradation: Continue operation if Sentry unavailable

## Data Models

### WorkoutRun Schema

```typescript
interface WorkoutRun {
  id: string;                          // UUID v4
  userId: string;                      // User identifier
  intendedIntensity: IntendedIntensity; // 'Low' | 'High'
  actualRPE: number;                   // 1-10 scale
  timestamp: Date;                     // ISO 8601 format
  workoutType?: string;                // Optional: running, cycling, etc.
  duration?: number;                   // Optional: minutes
  syncStatus: SyncStatus;              // 'pending' | 'synced' | 'failed'
  createdAt: Date;                     // Local creation time
  syncedAt?: Date;                     // Cloud sync time
}

type IntendedIntensity = 'Low' | 'High';
type SyncStatus = 'pending' | 'synced' | 'failed';
```

### IndexedDB Schema

```typescript
// Database: windward-workouts
// Version: 1

// Object Store: workouts
interface WorkoutsStore {
  keyPath: 'id';
  indexes: {
    userId: { unique: false };
    timestamp: { unique: false };
    syncStatus: { unique: false };
    'userId-timestamp': { unique: false }; // Compound index
  };
}

// Object Store: lockouts
interface LockoutsStore {
  keyPath: 'userId';
  data: {
    userId: string;
    lockedAt: Date;
    expiresAt: Date;
    bioFailureId: string;
  };
}

// Object Store: sync-queue
interface SyncQueueStore {
  keyPath: 'workoutId';
  data: {
    workoutId: string;
    retryCount: number;
    lastAttempt?: Date;
  };
}
```

### Drift Metrics Schema

```typescript
interface DriftMetrics {
  userId: string;
  timeWindow: TimeWindow;
  totalWorkouts: number;
  driftEventCount: number;
  driftEventRate: number;           // driftEvents / totalWorkouts
  averageDriftMagnitude: number;    // Mean of all drift magnitudes
  bioFailureDetected: boolean;
}
```

### Sentry Event Schemas

```typescript
// Breadcrumb for Drift Events
interface DriftBreadcrumb {
  type: 'info';
  category: 'run-readiness';
  message: string;                   // "Drift event detected"
  level: 'info';
  data: {
    workoutId: string;
    userId: string;
    intendedIntensity: IntendedIntensity;
    actualRPE: number;
    driftMagnitude: number;
    timestamp: string;
  };
}

// Alert for Bio-Failures
interface BioFailureAlert {
  message: string;                   // "Bio-failure pattern detected"
  level: 'error';
  tags: {
    feature: 'run-readiness';
    userId: string;
  };
  extra: {
    driftEventCount: number;
    timeWindow: {
      start: string;
      end: string;
    };
    lockoutActivated: boolean;
    lockoutExpiresAt: string;
  };
}
```


## Correctness Properties

A property is a characteristic or behavior that should hold true across all valid executions of a system—essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.

### Property 1: Workout Run Persistence

*For any* valid workout run with intended intensity (Low or High), actual RPE (1-10), and timestamp, logging the workout should result in a stored record containing all provided fields with a unique identifier.

**Validates: Requirements 1.1, 1.2, 1.3, 1.4**

### Property 2: Invalid RPE Rejection

*For any* RPE value outside the range [1, 10], attempting to log a workout should be rejected and return an error.

**Validates: Requirements 1.5**

### Property 3: Drift Classification Correctness

*For any* workout run, the drift classification should be:
- Drift event when intended is Low and RPE >= 7
- Drift event when intended is High and RPE >= 9
- Normal training otherwise

**Validates: Requirements 2.1, 2.2, 2.4**

### Property 4: Drift Magnitude Calculation

*For any* drift event, the recorded drift magnitude should equal the actual RPE minus the threshold (7 for Low, 9 for High).

**Validates: Requirements 2.3**

### Property 5: Bio-Failure Pattern Detection

*For any* 7-day time window and workout history, a bio-failure should be detected if and only if 3 or more drift events occurred within that window.

**Validates: Requirements 3.1, 3.2, 3.6**

### Property 6: Bio-Failure Metadata Completeness

*For any* detected bio-failure, the result should include the time window, drift event count, and trigger timestamp.

**Validates: Requirements 3.3**

### Property 7: Lockout Lifecycle

*For any* bio-failure detection, the system should activate a lockout that prevents High intensity selection, and the lockout should automatically expire exactly 48 hours after activation.

**Validates: Requirements 3.4, 3.5**

### Property 8: Sentry Breadcrumb for Drift Events

*For any* drift event, a Sentry breadcrumb should be recorded with drift details including intended intensity, actual RPE, drift magnitude, and contextual metadata.

**Validates: Requirements 4.1, 4.3**

### Property 9: Sentry Alert for Bio-Failures

*For any* bio-failure pattern, a Sentry alert should be emitted with pattern details including time window, drift event count, and user identifier.

**Validates: Requirements 4.2, 4.3**

### Property 10: Sentry Graceful Degradation

*For any* drift detection operation, if Sentry is unavailable, the drift detection logic should continue functioning normally and errors should be logged locally.

**Validates: Requirements 4.4**

### Property 11: Offline-First Persistence and Sync Queueing

*For any* workout run, saving it should result in immediate persistence to IndexedDB and automatic queueing for cloud sync.

**Validates: Requirements 5.1, 5.2**

### Property 12: Background Sync on Network Restoration

*For any* set of queued workout runs, when network connectivity is restored, all queued runs should be synced to the cloud database.

**Validates: Requirements 5.3**

### Property 13: Time-Range Query Correctness

*For any* time window, querying workout history should return only runs with timestamps within that window, ordered by timestamp descending (most recent first).

**Validates: Requirements 5.4, 5.5**

### Property 14: Storage Error Handling

*For any* IndexedDB operation failure, the system should return a descriptive error message indicating what failed.

**Validates: Requirements 5.6**

### Property 15: Drift Metrics Calculation

*For any* time period with workout data, the calculated metrics should correctly reflect:
- Total drift event count
- Average drift magnitude (mean of all drift magnitudes)
- Drift event rate (drift events / total workouts)

**Validates: Requirements 6.1, 6.2, 6.3**

## Error Handling

### Input Validation Errors

- **Invalid RPE**: Return error with message "RPE must be between 1 and 10"
- **Invalid Intended Intensity**: Return error with message "Intended intensity must be 'Low' or 'High'"
- **Missing Required Fields**: Return error listing missing fields

### Storage Errors

- **IndexedDB Unavailable**: Log error, attempt retry with exponential backoff
- **IndexedDB Quota Exceeded**: Alert user, suggest clearing old data
- **Sync Failure**: Queue for retry, log to Sentry breadcrumb

### Network Errors

- **Cloud Sync Timeout**: Retry with exponential backoff (max 3 attempts)
- **Cloud Sync Failure**: Keep in sync queue, retry on next network event
- **Partial Sync Success**: Mark successful runs as synced, retry failed runs

### Sentry Errors

- **Sentry Unavailable**: Log to console, continue operation
- **Sentry Rate Limit**: Queue events locally, flush when limit resets
- **Sentry Configuration Error**: Log warning, disable Sentry integration

### Lockout State Errors

- **Lockout State Corruption**: Reset to unlocked state, log to Sentry
- **Time Calculation Error**: Use server time as fallback, log discrepancy

## Testing Strategy

### Test-Driven Development Methodology

This project follows Strict Behavioral TDD. See `rules.md` for complete TDD methodology and security requirements.

**Key Principles**:
- Red-Green-Refactor: Write failing tests first (Vitest + RTL)
- Behavioral Testing: Test public contracts only, not implementation details
- Aggressive Edge Cases: Boundary values, null handling, state drift scenarios
- No Implementation Leaks: Mock only external boundaries (Cloud API, Sentry SDK)

### Dual Testing Approach

This feature requires both unit testing and property-based testing for comprehensive coverage:

- **Unit tests**: Verify specific examples, edge cases (empty data, boundary RPE values), and error conditions (invalid inputs, storage failures)
- **Property tests**: Verify universal properties across all inputs (drift classification logic, metric calculations, lockout lifecycle)

Together, these approaches ensure both concrete bug detection and general correctness validation.

## Security Requirements

All code must comply with security requirements defined in `rules.md`.

**Frontend Security Summary**:
- Input validation and sanitization (no XSS)
- No secrets in client code or `NEXT_PUBLIC_*` variables
- Tokens in HttpOnly cookies or memory (IndexedDB exception for offline PWA with strict CSP)
- HTTPS only, CORS configured, CSRF protection
- No PII in logs or query params

**Backend Security Summary**:
- Schema validation with Zod for all API inputs
- Authentication required; user data isolation (session userId only)
- Parameterized queries (no SQL injection)
- Rate limiting with @upstash/ratelimit or Next.js Middleware
- Generic error messages to client; detailed logs server-side only
- Sentry data scrubbing (hash/remove PII)

See `rules.md` for complete checklists and code examples.

## Property-Based Testing Configuration

We will use **fast-check** (for TypeScript/JavaScript) as the property-based testing library. Each property test must:

- Run a minimum of 100 iterations to ensure comprehensive input coverage
- Reference its corresponding design property using a comment tag
- Tag format: `// Feature: run-readiness, Property {number}: {property_text}`

### Property Test Implementation

Each correctness property listed above must be implemented as a single property-based test:

1. **Property 1**: Generate random valid workout runs, verify all fields are stored
2. **Property 2**: Generate random invalid RPE values, verify rejection
3. **Property 3**: Generate all combinations of intended intensity and RPE, verify drift classification
4. **Property 4**: Generate drift events, verify magnitude calculation
5. **Property 5**: Generate workout histories with varying drift counts, verify bio-failure detection
6. **Property 6**: Generate bio-failures, verify metadata completeness
7. **Property 7**: Generate bio-failures, verify lockout activation and 48-hour expiration
8. **Property 8**: Generate drift events, verify Sentry breadcrumbs
9. **Property 9**: Generate bio-failures, verify Sentry alerts
10. **Property 10**: Simulate Sentry unavailability, verify continued operation
11. **Property 11**: Generate workouts, verify IndexedDB persistence and sync queueing
12. **Property 12**: Generate queued workouts, simulate network restoration, verify cloud sync
13. **Property 13**: Generate workouts across time ranges, verify query correctness and ordering
14. **Property 14**: Simulate IndexedDB failures, verify error messages
15. **Property 15**: Generate workout histories, verify metric calculations

### Unit Testing Focus

Unit tests should focus on:

- Specific examples demonstrating correct drift detection (e.g., Low/RPE 8 = drift)
- Edge cases: RPE boundary values (1, 10), exactly 3 drift events in 7 days
- Error conditions: Sentry failures, IndexedDB quota exceeded, network timeouts
- Integration points: IndexedDB transactions, Background Sync API, Sentry SDK

### Test Coverage Goals

- 100% coverage of drift classification logic
- 100% coverage of bio-failure detection logic
- 100% coverage of lockout state machine transitions
- Comprehensive error handling validation
- Offline-first sync mechanism validation

## SystemDesign.md Content

### Exact JSON/TypeScript Schema for Logging a Workout Run

```typescript
// Complete WorkoutRun schema with all fields
interface WorkoutRun {
  // Core identifiers
  id: string;                          // UUID v4 format
  userId: string;                      // User identifier (UUID or auth ID)
  
  // Intensity data (core drift detection inputs)
  intendedIntensity: 'Low' | 'High';   // User's planned intensity
  actualRPE: number;                   // Rate of Perceived Exertion (1-10)
  
  // Temporal data
  timestamp: Date;                     // Workout completion time (ISO 8601)
  createdAt: Date;                     // Local creation time (ISO 8601)
  syncedAt?: Date;                     // Cloud sync time (ISO 8601, optional)
  
  // Optional metadata
  workoutType?: string;                // e.g., "running", "cycling", "strength"
  duration?: number;                   // Duration in minutes
  
  // Sync management
  syncStatus: 'pending' | 'synced' | 'failed';
}

// Example JSON representation
{
  "id": "550e8400-e29b-41d4-a716-446655440000",
  "userId": "user_abc123",
  "intendedIntensity": "Low",
  "actualRPE": 8,
  "timestamp": "2024-01-15T14:30:00.000Z",
  "createdAt": "2024-01-15T14:30:00.000Z",
  "syncedAt": "2024-01-15T14:30:05.123Z",
  "workoutType": "running",
  "duration": 45,
  "syncStatus": "synced"
}
```

### Architecture Diagram for Offline-First Sync Process

```mermaid
graph TB
    subgraph "Client (PWA)"
        UI[Workout Logging UI]
        DC[Drift Calculator]
        IDB[(IndexedDB)]
        SQ[Sync Queue Manager]
        BSW[Background Sync Worker]
    end
    
    subgraph "Service Worker"
        SW[Service Worker]
        BGS[Background Sync API]
    end
    
    subgraph "Cloud"
        API[Next.js API Route]
        DB[(Cloud Database)]
    end
    
    UI -->|1. Log Workout| DC
    DC -->|2. Analyze Drift| DC
    DC -->|3. Save Locally| IDB
    IDB -->|4. Success| SQ
    SQ -->|5. Queue Sync| SW
    SW -->|6. Register| BGS
    BGS -->|7. Network Available| BSW
    BSW -->|8. POST /api/workouts| API
    API -->|9. Persist| DB
    API -->|10. Success| BSW
    BSW -->|11. Update Status| IDB
    
    style IDB fill:#e1f5ff
    style DB fill:#ffe1e1
    style BGS fill:#f0f0f0
```

**Sync Flow Details**:

1. User logs workout through UI
2. Drift Calculator analyzes intensity and detects drift
3. Workout saved to IndexedDB immediately (offline-capable)
4. On successful save, Sync Queue Manager is notified
5. Sync Queue registers a background sync event with Service Worker
6. Service Worker uses Background Sync API to wait for network
7. When network is available, Background Sync Worker is triggered
8. Worker POSTs workout data to Next.js API route `/api/workouts/sync`
9. API route persists to cloud database (Postgres/Supabase/etc.)
10. On success, API returns confirmation
11. Worker updates IndexedDB to mark workout as synced

**Offline Behavior**:
- All operations work offline (save, query, drift detection)
- Sync queue accumulates pending workouts
- Background Sync API automatically retries when network returns
- No data loss even if app is closed

### State Machine Logic for 48-Hour High-Intensity Lockout

```mermaid
stateDiagram-v2
    [*] --> Unlocked: Initial State
    
    Unlocked --> Evaluating: Check Bio-Failure
    Evaluating --> Unlocked: < 3 Drift Events in 7 Days
    Evaluating --> Locked: >= 3 Drift Events in 7 Days
    
    Locked --> CheckExpiry: User Attempts High Intensity
    CheckExpiry --> Locked: < 48 Hours Elapsed
    CheckExpiry --> Unlocked: >= 48 Hours Elapsed
    
    Locked --> CheckExpiry2: Periodic Check
    CheckExpiry2 --> Locked: < 48 Hours Elapsed
    CheckExpiry2 --> Unlocked: >= 48 Hours Elapsed
    
    note right of Locked
        lockedAt: timestamp
        expiresAt: lockedAt + 48h
        reason: "Bio-failure detected"
    end note
```

**State Transitions**:

| Current State | Event | Condition | Next State | Action |
|--------------|-------|-----------|------------|--------|
| Unlocked | Bio-Failure Detected | drift_count >= 3 in 7 days | Locked | Store lockout timestamp, set expiresAt = now + 48h |
| Locked | Check Status | now < expiresAt | Locked | Return locked status with time remaining |
| Locked | Check Status | now >= expiresAt | Unlocked | Clear lockout record, allow High intensity |
| Unlocked | Check Status | - | Unlocked | Return unlocked status |

**Implementation Logic**:

```typescript
async function isHighIntensityLocked(userId: string): Promise<boolean> {
  const lockout = await getLockoutFromIndexedDB(userId);
  
  if (!lockout) {
    return false; // No lockout exists
  }
  
  const now = new Date();
  const expiresAt = new Date(lockout.expiresAt);
  
  if (now >= expiresAt) {
    // Lockout expired, clean up
    await removeLockoutFromIndexedDB(userId);
    return false;
  }
  
  // Still locked
  return true;
}

async function activateLockout(userId: string, bioFailure: BioFailureResult): Promise<void> {
  const now = new Date();
  const expiresAt = new Date(now.getTime() + 48 * 60 * 60 * 1000); // +48 hours
  
  const lockout: LockoutRecord = {
    userId,
    lockedAt: now,
    expiresAt,
    bioFailureId: generateUUID(),
    driftEventCount: bioFailure.driftEventCount,
    timeWindow: bioFailure.timeWindow
  };
  
  await saveLockoutToIndexedDB(lockout);
}
```

### Sentry Custom Event Injection Points

**Injection Point 1: Drift Event Detection**
- **Location**: `DriftCalculator.analyzeWorkout()` method, after drift classification
- **Event Type**: Breadcrumb (info level)
- **Trigger**: `isDriftEvent() === true`
- **Code Location**: `src/lib/drift/calculator.ts`

```typescript
// In DriftCalculator.analyzeWorkout()
if (result.isDrift) {
  Sentry.addBreadcrumb({
    type: 'info',
    category: 'run-readiness',
    message: 'Drift event detected',
    level: 'info',
    data: {
      workoutId: run.id,
      userId: run.userId,
      intendedIntensity: run.intendedIntensity,
      actualRPE: run.actualRPE,
      driftMagnitude: result.magnitude,
      timestamp: run.timestamp.toISOString()
    }
  });
}
```

**Injection Point 2: Bio-Failure Pattern Detection**
- **Location**: `BioFailureDetector.analyzePattern()` method, after pattern identification
- **Event Type**: Exception/Alert (error level)
- **Trigger**: `driftEventCount >= 3` in 7-day window
- **Code Location**: `src/lib/drift/bio-failure-detector.ts`

```typescript
// In BioFailureDetector.analyzePattern()
if (result.isBioFailure) {
  Sentry.captureException(new Error('Bio-failure pattern detected'), {
    level: 'error',
    tags: {
      feature: 'run-readiness',
      userId: userId
    },
    extra: {
      driftEventCount: result.driftEventCount,
      timeWindow: {
        start: result.timeWindow.startDate.toISOString(),
        end: result.timeWindow.endDate.toISOString()
      },
      lockoutActivated: true,
      lockoutExpiresAt: new Date(Date.now() + 48 * 60 * 60 * 1000).toISOString()
    }
  });
}
```

**Injection Point 3: Lockout Activation**
- **Location**: `LockoutStateManager.activateLockout()` method, after lockout is saved
- **Event Type**: Breadcrumb (warning level)
- **Trigger**: Bio-failure triggers lockout
- **Code Location**: `src/lib/drift/lockout-manager.ts`

```typescript
// In LockoutStateManager.activateLockout()
await saveLockoutToIndexedDB(lockout);

Sentry.addBreadcrumb({
  type: 'default',
  category: 'lockout',
  message: 'High-intensity lockout activated',
  level: 'warning',
  data: {
    userId,
    lockedAt: lockout.lockedAt.toISOString(),
    expiresAt: lockout.expiresAt.toISOString(),
    bioFailureId: lockout.bioFailureId
  }
});
```

**Injection Point 4: Sync Failures**
- **Location**: `BackgroundSyncWorker.syncToCloud()` method, in catch block
- **Event Type**: Breadcrumb (error level)
- **Trigger**: Cloud sync fails after retries
- **Code Location**: `src/workers/sync-worker.ts`

```typescript
// In BackgroundSyncWorker.syncToCloud() catch block
catch (error) {
  Sentry.addBreadcrumb({
    type: 'error',
    category: 'sync',
    message: 'Cloud sync failed',
    level: 'error',
    data: {
      workoutId: workout.id,
      userId: workout.userId,
      retryCount: syncQueueItem.retryCount,
      error: error.message
    }
  });
}
```

### Sentry Event Summary

| Event Type | Severity | Trigger | Purpose |
|-----------|----------|---------|---------|
| Drift Breadcrumb | Info | Single drift event | Track individual intensity discrepancies |
| Bio-Failure Alert | Error | 3+ drifts in 7 days | Alert to overtraining pattern |
| Lockout Breadcrumb | Warning | Lockout activated | Track protective interventions |
| Sync Error Breadcrumb | Error | Cloud sync failure | Monitor sync reliability |

