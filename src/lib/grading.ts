export interface MCScore {
  scorePct: number;
  passed: boolean;
  correctCount: number;
  total: number;
}

/**
 * Scores a multiple-choice submission against the authoritative question set.
 * Lives outside the API route so it can be unit-tested.
 */
export function scoreMC(questions: Array<{ correct: number }>, answers: number[], passPct: number): MCScore {
  const total = questions.length;
  let correctCount = 0;
  questions.forEach((q, i) => {
    if (answers[i] === q.correct) correctCount++;
  });
  const scorePct = total ? Math.round((correctCount / total) * 100) : 0;
  return { scorePct, passed: scorePct >= passPct, correctCount, total };
}
