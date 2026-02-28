# Implementation Plan: Run Readiness

## Overview

This implementation plan breaks down the run readiness feature into discrete coding tasks. Each task builds incrementally on previous work, with testing integrated throughout to catch errors early. The implementation follows offline-first PWA architecture with IndexedDB for local storage and background sync for cloud persistence.

## Development Workflow

After completing each task or logical unit of work:
1. Run tests to verify implementation: `npm test -- --run`
2. Stage changes: `git add -A`
3. Commit with conventional format: `git commit -m "type: description"`
4. Use commit types: `feat:` (new features), `fix:` (bug fixes), `test:` (test updates), `refactor:` (code refactoring)
5. Include requirement references in commit message body when applicable

## Tasks

- [x] 1. Set up project structure and core types
  - Create `src/lib/drift/` directory for drift detection logic
  - Define TypeScript interfaces for WorkoutRun, DriftAnalysisResult, BioFailureResult, LockoutStatus
  - Define IntendedIntensity and SyncStatus types
  - Set up Vitest configuration for testing
  - Install dependencies: `@upstash/ratelimit`, `@upstash/redis`, `zod`, `fast-check`, `fake-indexeddb`
  - _Requirements: 1.1, 1.2, 1.3, 1.4_

- [ ] 2. Implement Drift Calculator
  - [ ] 2.1 Write Vitest tests for DriftCalculator (Red phase)
    - Test drift detection for Low intensity (RPE < 7 = normal, RPE >= 7 = drift)
    - Test drift detection for High intensity (RPE < 9 = normal, RPE >= 9 = drift)
    - Test drift magnitude calculation
    - Test boundary values (RPE 1, 6, 7, 8, 9, 10)
    - Test invalid RPE values (0, 11, decimals, negative)
    - _Requirements: 2.1, 2.2, 2.3, 2.4, 1.5_
  
  - [ ] 2.2 Implement DriftCalculator class (Green phase)
    - Implement `analyzeWorkout()` method
    - Implement `isDriftEvent()` method with threshold logic
    - Implement `calculateDriftMagnitude()` method
    - Implement RPE validation (1-10 integer range)
    - _Requirements: 2.1, 2.2, 2.3, 2.4, 1.5_
  
  - [ ]* 2.3 Write property test for drift classification
    - **Property 3: Drift Classification Correctness**
    - **Validates: Requirements 2.1, 2.2, 2.4**
    - Generate random workout runs with all intensity/RPE combinations
    - Verify classification matches expected rules
  
  - [ ]* 2.4 Write property test for drift magnitude
    - **Property 4: Drift Magnitude Calculation**
    - **Validates: Requirements 2.3**
    - Generate random drift events
    - Verify magnitude = actualRPE - threshold
  
  - [ ]* 2.5 Write property test for invalid RPE rejection
    - **Property 2: Invalid RPE Rejection**
    - **Validates: Requirements 1.5**
    - Generate random invalid RPE values (< 1, > 10, decimals)
    - Verify all are rejected with errors

- [ ] 3. Implement IndexedDB Storage Service
  - [ ] 3.1 Write Vitest tests for WorkoutStorageService (Red phase)
    - Test saving workout to IndexedDB
    - Test querying workouts by time range
    - Test ordering by timestamp (descending)
    - Test empty result handling
    - Test IndexedDB error handling
    - Use `fake-indexeddb` for testing
    - _Requirements: 5.1, 5.4, 5.5, 5.6_
  
  - [ ] 3.2 Implement WorkoutStorageService class (Green phase)
    - Set up IndexedDB database schema (workouts, lockouts, sync-queue stores)
    - Implement `saveWorkout()` method
    - Implement `getWorkouts()` method with time range filtering
    - Implement error handling with descriptive messages
    - _Requirements: 5.1, 5.4, 5.5, 5.6_
  
  - [ ]* 3.3 Write property test for workout persistence
    - **Property 1: Workout Run Persistence**
    - **Validates: Requirements 1.1, 1.2, 1.3, 1.4**
    - Generate random valid workout runs
    - Verify all fields are stored correctly with unique IDs
  
  - [ ]* 3.4 Write property test for time-range queries
    - **Property 13: Time-Range Query Correctness**
    - **Validates: Requirements 5.4, 5.5**
    - Generate workouts with random timestamps
    - Verify queries return correct subset, ordered descending
  
  - [ ]* 3.5 Write property test for storage error handling
    - **Property 14: Storage Error Handling**
    - **Validates: Requirements 5.6**
    - Simulate IndexedDB failures
    - Verify descriptive error messages returned

- [ ] 4. Checkpoint - Ensure all tests pass
  - Run `vitest --run` to verify all tests pass
  - Ensure drift calculation and storage work correctly
  - Ask the user if questions arise

- [ ] 5. Implement Background Sync Service
  - [ ] 5.1 Write Vitest tests for sync queueing (Red phase)
    - Test workout queued for sync after save
    - Test sync queue retrieval
    - Test marking workouts as synced
    - Test retry logic for failed syncs
    - _Requirements: 5.2, 5.3_
  
  - [ ] 5.2 Implement sync queue management (Green phase)
    - Implement `queueForSync()` method
    - Implement `getSyncQueue()` method
    - Implement `markAsSynced()` method
    - Add sync status tracking to IndexedDB
    - _Requirements: 5.2_
  
  - [ ] 5.3 Implement Background Sync Worker
    - Create service worker with background sync registration
    - Implement sync event handler
    - Implement `syncToCloud()` method with retry logic
    - Handle network errors gracefully
    - _Requirements: 5.3_
  
  - [ ]* 5.4 Write property test for sync queueing
    - **Property 11: Offline-First Persistence and Sync Queueing**
    - **Validates: Requirements 5.1, 5.2**
    - Generate random workouts
    - Verify immediate IndexedDB save and sync queue entry
  
  - [ ]* 5.5 Write property test for background sync
    - **Property 12: Background Sync on Network Restoration**
    - **Validates: Requirements 5.3**
    - Generate queued workouts
    - Simulate network restoration
    - Verify all queued runs synced to cloud

- [ ] 6. Implement Bio-Failure Detector
  - [ ] 6.1 Write Vitest tests for BioFailureDetector (Red phase)
    - Test drift event counting in 7-day window
    - Test bio-failure detection (>= 3 drift events)
    - Test non-bio-failure (< 3 drift events)
    - Test metadata completeness (time window, count)
    - Test edge case: exactly 3 drift events
    - _Requirements: 3.1, 3.2, 3.3, 3.6_
  
  - [ ] 6.2 Implement BioFailureDetector class (Green phase)
    - Implement `analyzePattern()` method
    - Implement `getDriftEvents()` method with 7-day window query
    - Implement drift event counting logic
    - Implement bio-failure threshold check (>= 3 events)
    - _Requirements: 3.1, 3.2, 3.3, 3.6_
  
  - [ ]* 6.3 Write property test for bio-failure detection
    - **Property 5: Bio-Failure Pattern Detection**
    - **Validates: Requirements 3.1, 3.2, 3.6**
    - Generate workout histories with varying drift counts
    - Verify bio-failure detected iff >= 3 drift events in 7 days
  
  - [ ]* 6.4 Write property test for bio-failure metadata
    - **Property 6: Bio-Failure Metadata Completeness**
    - **Validates: Requirements 3.3**
    - Generate bio-failure scenarios
    - Verify result includes time window, count, timestamp

- [ ] 7. Implement Lockout State Manager
  - [ ] 7.1 Write Vitest tests for LockoutStateManager (Red phase)
    - Test lockout activation on bio-failure
    - Test lockout status check (locked vs unlocked)
    - Test lockout expiration after 48 hours
    - Test lockout persistence to IndexedDB
    - Mock system time for expiration testing
    - _Requirements: 3.4, 3.5_
  
  - [ ] 7.2 Implement LockoutStateManager class (Green phase)
    - Implement `activateLockout()` method
    - Implement `isHighIntensityLocked()` method with expiration check
    - Implement `getLockoutStatus()` method
    - Store lockout state in IndexedDB lockouts store
    - _Requirements: 3.4, 3.5_
  
  - [ ]* 7.3 Write property test for lockout lifecycle
    - **Property 7: Lockout Lifecycle**
    - **Validates: Requirements 3.4, 3.5**
    - Generate bio-failures
    - Verify lockout activates and expires after exactly 48 hours
    - Test with mocked time advancement

- [ ] 8. Checkpoint - Ensure all tests pass
  - Run `vitest --run` to verify all tests pass
  - Ensure bio-failure detection and lockout logic work correctly
  - Ask the user if questions arise

- [ ] 9. Implement Sentry Monitor
  - [ ] 9.1 Write Vitest tests for SentryMonitor (Red phase)
    - Test drift event breadcrumb creation
    - Test bio-failure alert emission
    - Test metadata inclusion in events
    - Test graceful degradation when Sentry unavailable
    - Mock Sentry SDK for testing
    - _Requirements: 4.1, 4.2, 4.3, 4.4_
  
  - [ ] 9.2 Implement SentryMonitor class (Green phase)
    - Implement `recordDriftBreadcrumb()` method
    - Implement `alertBioFailure()` method
    - Implement `addContext()` method for metadata
    - Implement error handling for Sentry unavailability
    - Configure Sentry with beforeSend for PII scrubbing
    - _Requirements: 4.1, 4.2, 4.3, 4.4_
  
  - [ ]* 9.3 Write property test for drift breadcrumbs
    - **Property 8: Sentry Breadcrumb for Drift Events**
    - **Validates: Requirements 4.1, 4.3**
    - Generate random drift events
    - Verify breadcrumbs created with correct data and metadata
  
  - [ ]* 9.4 Write property test for bio-failure alerts
    - **Property 9: Sentry Alert for Bio-Failures**
    - **Validates: Requirements 4.2, 4.3**
    - Generate bio-failure patterns
    - Verify alerts emitted with pattern details
  
  - [ ]* 9.5 Write property test for Sentry graceful degradation
    - **Property 10: Sentry Graceful Degradation**
    - **Validates: Requirements 4.4**
    - Simulate Sentry unavailability
    - Verify drift detection continues functioning

- [ ] 10. Implement Drift Metrics Calculator
  - [ ] 10.1 Write Vitest tests for metrics calculation (Red phase)
    - Test drift event count calculation
    - Test average drift magnitude calculation
    - Test drift event rate calculation
    - Test edge case: no workouts (all metrics = 0)
    - Test edge case: no drift events (rate = 0)
    - _Requirements: 6.1, 6.2, 6.3, 6.4_
  
  - [ ] 10.2 Implement metrics calculation methods (Green phase)
    - Implement `calculateDriftMetrics()` method
    - Implement drift event counting
    - Implement average magnitude calculation
    - Implement drift rate calculation (events / total workouts)
    - Handle empty data gracefully (return zeros)
    - _Requirements: 6.1, 6.2, 6.3, 6.4_
  
  - [ ]* 10.3 Write property test for drift metrics
    - **Property 15: Drift Metrics Calculation**
    - **Validates: Requirements 6.1, 6.2, 6.3**
    - Generate workout histories with known drift patterns
    - Verify all metrics calculated correctly

- [ ] 11. Create Next.js API routes
  - [ ] 11.1 Implement POST /api/workouts route
    - Set up Zod schema validation for workout input
    - Implement authentication check (getServerSession)
    - Implement rate limiting with @upstash/ratelimit
    - Call DriftCalculator to analyze workout
    - Save to IndexedDB via WorkoutStorageService
    - Queue for background sync
    - Return drift analysis result
    - _Requirements: 1.1, 1.2, 1.3, 1.4, 1.5, 2.1, 2.2, 2.3, 2.4, 5.1, 5.2_
  
  - [ ] 11.2 Implement POST /api/workouts/sync route
    - Set up Zod schema validation for sync payload
    - Implement authentication check
    - Verify all workouts belong to authenticated user
    - Persist workouts to cloud database
    - Return sync result with success/failure counts
    - _Requirements: 5.3_
  
  - [ ] 11.3 Implement GET /api/workouts route
    - Implement authentication check
    - Validate time range parameters
    - Query workouts from cloud database (fallback to IndexedDB)
    - Filter by authenticated userId only
    - Return workouts ordered by timestamp descending
    - _Requirements: 5.4, 5.5_
  
  - [ ] 11.4 Implement GET /api/drift/metrics route
    - Implement authentication check
    - Validate time range parameters
    - Calculate drift metrics for user's workout history
    - Return metrics (drift count, average magnitude, rate)
    - _Requirements: 6.1, 6.2, 6.3, 6.4_
  
  - [ ] 11.5 Implement GET /api/lockout/status route
    - Implement authentication check
    - Check lockout status for authenticated user
    - Return lockout status with expiration time if locked
    - _Requirements: 3.4, 3.5_
  
  - [ ]* 11.6 Write integration tests for API routes
    - Test complete flow: log workout → detect drift → check lockout
    - Test authentication failures
    - Test rate limiting
    - Test user data isolation

- [ ] 12. Checkpoint - Ensure all tests pass
  - Run `vitest --run` to verify all tests pass
  - Test API routes manually with curl or Postman
  - Ensure all tests pass, ask the user if questions arise

- [ ] 13. Implement workout logging UI component
  - [ ] 13.1 Create WorkoutLogForm component
    - Create form with intended intensity selector (Low/High radio buttons)
    - Create RPE input (number input 1-10 with slider)
    - Create optional workout type and duration fields
    - Implement client-side validation (immediate feedback)
    - Disable High intensity option when lockout is active
    - Show lockout message with expiration time
    - _Requirements: 1.1, 1.2, 3.4, 3.5_
  
  - [ ] 13.2 Implement form submission handler
    - Call POST /api/workouts on submit
    - Handle validation errors (display to user)
    - Handle drift event response (show drift notification)
    - Handle bio-failure response (show lockout notification)
    - Clear form on successful submission
    - _Requirements: 1.1, 1.2, 1.5, 2.1, 2.2, 3.4_
  
  - [ ]* 13.3 Write RTL tests for WorkoutLogForm
    - Test form rendering
    - Test input validation feedback
    - Test lockout UI state (High disabled, message shown)
    - Test form submission and clearing
    - Test error display

- [ ] 14. Implement drift metrics dashboard component
  - [ ] 14.1 Create DriftMetricsDashboard component
    - Fetch drift metrics from GET /api/drift/metrics
    - Display total drift events
    - Display average drift magnitude
    - Display drift event rate
    - Show time range selector (7 days, 30 days, 90 days)
    - _Requirements: 6.1, 6.2, 6.3_
  
  - [ ]* 14.2 Write RTL tests for DriftMetricsDashboard
    - Test metrics display
    - Test empty state (no workouts)
    - Test time range selection
    - Test loading and error states

- [ ] 15. Wire Sentry integration throughout the system
  - [ ] 15.1 Configure Sentry in Next.js app
    - Set up Sentry SDK in `instrumentation.ts`
    - Configure beforeSend for PII scrubbing (hash userId)
    - Set up error boundaries for React components
    - _Requirements: 4.1, 4.2, 4.3, 4.4_
  
  - [ ] 15.2 Integrate Sentry into DriftCalculator
    - Call SentryMonitor.recordDriftBreadcrumb() when drift detected
    - Include all required metadata (intended, actual, magnitude)
    - _Requirements: 4.1, 4.3_
  
  - [ ] 15.3 Integrate Sentry into BioFailureDetector
    - Call SentryMonitor.alertBioFailure() when bio-failure detected
    - Include pattern details (time window, count, userId)
    - _Requirements: 4.2, 4.3_
  
  - [ ] 15.4 Integrate Sentry into LockoutStateManager
    - Add breadcrumb when lockout activated
    - Include lockout details (lockedAt, expiresAt)
    - _Requirements: 4.3_

- [ ] 16. Implement bio-failure detection integration
  - [ ] 16.1 Add bio-failure check to workout logging flow
    - After saving workout, query last 7 days of workouts
    - Call BioFailureDetector.analyzePattern()
    - If bio-failure detected, activate lockout via LockoutStateManager
    - Emit Sentry alert for bio-failure
    - Return bio-failure status in API response
    - _Requirements: 3.1, 3.2, 3.3, 3.4_
  
  - [ ]* 16.2 Write integration test for bio-failure flow
    - Log 3 drift events within 7 days
    - Verify bio-failure detected
    - Verify lockout activated
    - Verify Sentry alert emitted
    - Verify High intensity disabled for 48 hours

- [ ] 17. Final checkpoint - Ensure all tests pass
  - Run `vitest --run` to verify all tests pass
  - Test complete user flow: log workouts → detect drift → trigger bio-failure → lockout → expiration
  - Verify offline functionality (disable network, log workouts, re-enable network, verify sync)
  - Ensure all tests pass, ask the user if questions arise

## Notes

- Tasks marked with `*` are optional and can be skipped for faster MVP
- Each task references specific requirements for traceability
- Property tests use fast-check with minimum 100 iterations
- All code must comply with security rules in `rules.md`
- Follow Strict Behavioral TDD: write tests first, verify they fail, then implement
