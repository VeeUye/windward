/**
 * Core type definitions for drift detection system
 * Requirements: 1.1, 1.2, 1.3, 1.4
 */

/**
 * Intended workout intensity level
 */
export type IntendedIntensity = 'Low' | 'High';

/**
 * Synchronization status for workout runs
 */
export type SyncStatus = 'pending' | 'synced' | 'failed';

/**
 * Complete workout run record
 * Requirements: 1.1, 1.2, 1.3, 1.4
 */
export interface WorkoutRun {
  /** Unique identifier (UUID v4) */
  id: string;
  
  /** User identifier */
  userId: string;
  
  /** User's planned intensity level */
  intendedIntensity: IntendedIntensity;
  
  /** Rate of Perceived Exertion (1-10 scale) */
  actualRPE: number;
  
  /** Workout completion timestamp */
  timestamp: Date;
  
  /** Optional workout type (e.g., running, cycling) */
  workoutType?: string;
  
  /** Optional duration in minutes */
  duration?: number;
  
  /** Cloud synchronization status */
  syncStatus: SyncStatus;
  
  /** Local creation timestamp */
  createdAt: Date;
  
  /** Cloud sync timestamp (optional) */
  syncedAt?: Date;
}

/**
 * Result of drift analysis for a single workout
 * Requirements: 2.1, 2.2, 2.3, 2.4
 */
export interface DriftAnalysisResult {
  /** Whether this workout is classified as a drift event */
  isDrift: boolean;
  
  /** Magnitude of drift (actualRPE - threshold) */
  magnitude: number;
  
  /** RPE threshold used for drift detection */
  threshold: number;
}

/**
 * Time window for pattern analysis
 */
export interface TimeWindow {
  /** Start of time window */
  startDate: Date;
  
  /** End of time window */
  endDate: Date;
}

/**
 * Result of bio-failure pattern analysis
 * Requirements: 3.1, 3.2, 3.3, 3.6
 */
export interface BioFailureResult {
  /** Whether a bio-failure pattern was detected */
  isBioFailure: boolean;
  
  /** Number of drift events in the time window */
  driftEventCount: number;
  
  /** Time window analyzed */
  timeWindow: TimeWindow;
  
  /** Timestamp when bio-failure was detected (optional) */
  triggeredAt?: Date;
}

/**
 * Lockout state for high-intensity workouts
 * Requirements: 3.4, 3.5
 */
export interface LockoutStatus {
  /** Whether high-intensity workouts are currently locked */
  isLocked: boolean;
  
  /** Timestamp when lockout was activated (optional) */
  lockedAt?: Date;
  
  /** Timestamp when lockout expires (optional) */
  expiresAt?: Date;
  
  /** Reason for lockout (optional) */
  reason?: string;
}

/**
 * Drift event record for monitoring
 * Requirements: 4.1, 4.3
 */
export interface DriftEvent {
  /** Workout identifier */
  workoutId: string;
  
  /** User identifier */
  userId: string;
  
  /** Intended intensity level */
  intendedIntensity: IntendedIntensity;
  
  /** Actual RPE reported */
  actualRPE: number;
  
  /** Magnitude of drift */
  driftMagnitude: number;
  
  /** Event timestamp */
  timestamp: Date;
}

/**
 * Result of cloud synchronization operation
 * Requirements: 5.3
 */
export interface SyncResult {
  /** Number of successfully synced workouts */
  syncedCount: number;
  
  /** Number of failed sync attempts */
  failedCount: number;
  
  /** Error messages from failed syncs */
  errors: string[];
}

/**
 * Drift metrics for a time period
 * Requirements: 6.1, 6.2, 6.3, 6.4
 */
export interface DriftMetrics {
  /** User identifier */
  userId: string;
  
  /** Time window for metrics */
  timeWindow: TimeWindow;
  
  /** Total number of workouts in period */
  totalWorkouts: number;
  
  /** Number of drift events detected */
  driftEventCount: number;
  
  /** Drift event rate (events / total workouts) */
  driftEventRate: number;
  
  /** Average magnitude of drift events */
  averageDriftMagnitude: number;
  
  /** Whether bio-failure was detected */
  bioFailureDetected: boolean;
}
