import { describe, it, expect } from 'vitest';
import { scoreMC } from '@/lib/grading';

const QUESTIONS = [{ correct: 1 }, { correct: 0 }, { correct: 2 }, { correct: 1 }];

describe('scoreMC', () => {
  it('scores a perfect submission as 100% and passed', () => {
    const r = scoreMC(QUESTIONS, [1, 0, 2, 1], 70);
    expect(r).toEqual({ scorePct: 100, passed: true, correctCount: 4, total: 4 });
  });

  it('scores a failing submission below the pass threshold', () => {
    const r = scoreMC(QUESTIONS, [0, 1, 0, 0], 70);
    expect(r.scorePct).toBe(0);
    expect(r.passed).toBe(false);
    expect(r.correctCount).toBe(0);
  });

  it('passes exactly at the threshold', () => {
    // 3/4 = 75%
    const r = scoreMC(QUESTIONS, [1, 0, 2, 0], 75);
    expect(r.scorePct).toBe(75);
    expect(r.passed).toBe(true);
  });

  it('fails just under the threshold', () => {
    const r = scoreMC(QUESTIONS, [1, 0, 2, 0], 76);
    expect(r.passed).toBe(false);
  });

  it('rounds the percentage', () => {
    const r = scoreMC([{ correct: 0 }, { correct: 0 }, { correct: 0 }], [0, 1, 1], 50);
    expect(r.scorePct).toBe(33);
  });

  it('handles an empty question set without dividing by zero', () => {
    const r = scoreMC([], [], 70);
    expect(r.scorePct).toBe(0);
    expect(r.passed).toBe(false);
    expect(r.total).toBe(0);
  });
});
