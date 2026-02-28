import { describe, it, expect } from 'vitest';
import type {
  IntendedIntensity,
  SyncStatus,
  WorkoutRun,
  DriftAnalysisResult,
  BioFailureResult,
  LockoutStatus,
} from './types';

describe('Core Types', () => {
  describe('IntendedIntensity', () => {
    it('should accept Low and High values', () => {
      const low: IntendedIntensity = 'Low';
      const high: IntendedIntensity = 'High';
      
      expect(low).toBe('Low');
      expect(high).toBe('High');
    });
  });

  describe('SyncStatus', () => {
    it('should accept pending, synced, and failed values', () => {
      const pending: SyncStatus = 'pending';
      const synced: SyncStatus = 'synced';
      const failed: SyncStatus = 'failed';
      
      expect(pending).toBe('pending');
      expect(synced).toBe('synced');
      expect(failed).toBe('failed');
    });
  });

  describe('WorkoutRun', () => {
    it('should create a valid workout run object', () => {
      const workout: WorkoutRun = {
        id: '550e8400-e29b-41d4-a716-446655440000',
        userId: 'user_123',
        intendedIntensity: 'Low',
        actualRPE: 8,
        timestamp: new Date('2024-01-15T14:30:00.000Z'),
        syncStatus: 'pending',
        createdAt: new Date('2024-01-15T14:30:00.000Z'),
      };
      
      expect(workout.id).toBe('550e8400-e29b-41d4-a716-446655440000');
      expect(workout.userId).toBe('user_123');
      expect(workout.intendedIntensity).toBe('Low');
      expect(workout.actualRPE).toBe(8);
      expect(workout.syncStatus).toBe('pending');
    });

    it('should support optional fields', () => {
      const workout: WorkoutRun = {
        id: '550e8400-e29b-41d4-a716-446655440000',
        userId: 'user_123',
        intendedIntensity: 'High',
        actualRPE: 9,
        timestamp: new Date(),
        workoutType: 'running',
        duration: 45,
        syncStatus: 'synced',
        createdAt: new Date(),
        syncedAt: new Date(),
      };
      
      expect(workout.workoutType).toBe('running');
      expect(workout.duration).toBe(45);
      expect(workout.syncedAt).toBeInstanceOf(Date);
    });
  });

  describe('DriftAnalysisResult', () => {
    it('should create a valid drift analysis result', () => {
      const result: DriftAnalysisResult = {
        isDrift: true,
        magnitude: 1,
        threshold: 7,
      };
      
      expect(result.isDrift).toBe(true);
      expect(result.magnitude).toBe(1);
      expect(result.threshold).toBe(7);
    });
  });

  describe('BioFailureResult', () => {
    it('should create a valid bio-failure result', () => {
      const result: BioFailureResult = {
        isBioFailure: true,
        driftEventCount: 3,
        timeWindow: {
          startDate: new Date('2024-01-01'),
          endDate: new Date('2024-01-08'),
        },
        triggeredAt: new Date('2024-01-08'),
      };
      
      expect(result.isBioFailure).toBe(true);
      expect(result.driftEventCount).toBe(3);
      expect(result.timeWindow.startDate).toBeInstanceOf(Date);
      expect(result.triggeredAt).toBeInstanceOf(Date);
    });
  });

  describe('LockoutStatus', () => {
    it('should create a valid lockout status', () => {
      const status: LockoutStatus = {
        isLocked: true,
        lockedAt: new Date('2024-01-08'),
        expiresAt: new Date('2024-01-10'),
        reason: 'Bio-failure detected',
      };
      
      expect(status.isLocked).toBe(true);
      expect(status.lockedAt).toBeInstanceOf(Date);
      expect(status.expiresAt).toBeInstanceOf(Date);
      expect(status.reason).toBe('Bio-failure detected');
    });

    it('should support unlocked state', () => {
      const status: LockoutStatus = {
        isLocked: false,
      };
      
      expect(status.isLocked).toBe(false);
      expect(status.lockedAt).toBeUndefined();
      expect(status.expiresAt).toBeUndefined();
    });
  });
});
