import { describe, expect, it } from 'vitest';
import {
  beToCeYear,
  calculateDueDate,
  ceToBeYear,
  diffDaysISO,
  evaluateDrawingDeadline,
  formatDateDisplay,
} from './dateUtils';
import { Drawing, PreparationStatus, Priority, ReviewStatus } from '../types/models';

function makeDrawing(overrides: Partial<Drawing> = {}): Drawing {
  return {
    id: 'dwg-test-1',
    projectId: 'proj-1',
    drawingNo: 'OU1-AR-SD-001',
    description: 'Test Shop Drawing',
    discipline: 'AR',
    zone: 'Zone A',
    leadTimeDays: 30,
    assignedUserId: 'u-4',
    reviewerId: 'u-2',
    priority: Priority.Medium,
    preparationStatus: PreparationStatus.InProgress,
    reviewStatus: ReviewStatus.NotSubmitted,
    currentRevision: 'Rev.00',
    revisions: [],
    reviewLogs: [],
    ...overrides,
  };
}

describe('dateUtils — ONEUP Date & Deadline Business Logic', () => {
  it('calculates Due Date across month-end, year-end, and leap years', () => {
    // Non-leap year Feb (2026)
    expect(calculateDueDate('2026-03-01', 1)).toBe('2026-02-28');
    expect(calculateDueDate('2026-03-31', 31)).toBe('2026-02-28');

    // Leap year Feb (2024)
    expect(calculateDueDate('2024-03-01', 1)).toBe('2024-02-29');
    expect(calculateDueDate('2024-03-15', 15)).toBe('2024-02-29');

    // Year-end boundary
    expect(calculateDueDate('2026-01-10', 15)).toBe('2025-12-26');
  });

  it('converts between Thai Buddhist Era (พ.ศ.) and Gregorian (ค.ศ.)', () => {
    expect(ceToBeYear(2026)).toBe(2569);
    expect(beToCeYear(2569)).toBe(2026);
    // Already CE year stays unchanged
    expect(beToCeYear(2026)).toBe(2026);
  });

  it('formats ISO dates in BE and CE modes and handles empty/invalid input', () => {
    expect(formatDateDisplay('2026-02-28', 'BE')).toBe('28 ก.พ. 2569');
    expect(formatDateDisplay('2026-02-28', 'CE')).toBe('28 Feb 2026');
    expect(formatDateDisplay(undefined, 'BE')).toBe('—');
  });

  it('computes calendar day differences accurately', () => {
    expect(diffDaysISO('2026-03-05', '2026-03-01')).toBe(4);
    expect(diffDaysISO('2026-02-28', '2026-03-01')).toBe(-1);
  });

  it('evaluates remaining, due today, and overdue states before submission', () => {
    // Construction Start = 2026-04-30, Lead Time = 30 => Due Date = 2026-03-31
    const drawing = makeDrawing({ leadTimeDays: 30, reviewStatus: ReviewStatus.NotSubmitted });

    const before = evaluateDrawingDeadline(drawing, '2026-04-30', '2026-03-25');
    expect(before.dueDateISO).toBe('2026-03-31');
    expect(before.state).toBe('remaining');
    expect(before.days).toBe(6);
    expect(before.isOverdueNow).toBe(false);

    const onDue = evaluateDrawingDeadline(drawing, '2026-04-30', '2026-03-31');
    expect(onDue.state).toBe('due_today');
    expect(onDue.days).toBe(0);
    expect(onDue.isOverdueNow).toBe(false);

    const after = evaluateDrawingDeadline(drawing, '2026-04-30', '2026-04-05');
    expect(after.state).toBe('overdue');
    expect(after.days).toBe(5);
    expect(after.isOverdueNow).toBe(true);
  });

  it('stops counting overdue days once submitted and uses actual submission date', () => {
    // Due Date = 2026-03-31
    const submittedLate = makeDrawing({
      leadTimeDays: 30,
      reviewStatus: ReviewStatus.UnderReview,
      latestSubmittedAt: '2026-04-02', // 2 days after due date
    });
    // Even if today is 2026-04-20, delay remains frozen at 2 days
    const resLate = evaluateDrawingDeadline(submittedLate, '2026-04-30', '2026-04-20');
    expect(resLate.state).toBe('submitted_late');
    expect(resLate.days).toBe(2);
    expect(resLate.isOverdueNow).toBe(false);

    const submittedOnTime = makeDrawing({
      leadTimeDays: 30,
      reviewStatus: ReviewStatus.Submitted,
      latestSubmittedAt: '2026-03-29',
    });
    const resOnTime = evaluateDrawingDeadline(submittedOnTime, '2026-04-30', '2026-04-20');
    expect(resOnTime.state).toBe('submitted_on_time');
    expect(resOnTime.days).toBe(2);
    expect(resOnTime.isOverdueNow).toBe(false);
  });

  it('treats Approved as non-overdue and Revise & Resubmit as pending resubmission', () => {
    const approved = makeDrawing({
      leadTimeDays: 30,
      reviewStatus: ReviewStatus.Approved,
      latestSubmittedAt: '2026-03-31',
    });
    const resApproved = evaluateDrawingDeadline(approved, '2026-04-30', '2026-04-15');
    expect(resApproved.state).toBe('approved');
    expect(resApproved.isOverdueNow).toBe(false);

    const revise = makeDrawing({
      leadTimeDays: 30,
      reviewStatus: ReviewStatus.ReviseResubmit,
      latestSubmittedAt: '2026-03-28',
    });
    const resRevise = evaluateDrawingDeadline(revise, '2026-04-30', '2026-04-03');
    expect(resRevise.state).toBe('overdue');
    expect(resRevise.days).toBe(3);
    expect(resRevise.isOverdueNow).toBe(true);
  });
});
