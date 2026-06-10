export type Role = 'admin' | 'learner';

export interface User {
  id: string;
  name: string;
  email?: string;
  title?: string;
  role: Role;
  color?: string;
  assignedModules?: string[];
  /** moduleId -> due date (epoch ms) for assignments that have one. */
  dueDates?: Record<string, number>;
}

export interface MCQuestion {
  text: string;
  options: string[];
  correct: number;
  explanation?: string;
}

export interface ModuleItem {
  id: string;
  type: 'lesson' | 'mc' | 'open' | 'file';
  title: string;
  lesson?: {
    body?: string;
    videoUrl?: string;
  };
  mc?: {
    passPct: number;
    questions: MCQuestion[];
  };
  open?: {
    prompt?: string;
    maxScore?: number;
  };
  file?: {
    instructions?: string;
    maxScore?: number;
    accept?: string;
  };
}

export interface ModuleLanding {
  title?: string;
  tagline?: string;
  heroSrc?: string;
  intro?: string;
}

export interface Module {
  id: string;
  title: string;
  emoji?: string;
  color?: string;
  archived?: boolean;
  published?: boolean;
  landing?: ModuleLanding;
  items: ModuleItem[];
}

export interface ProgressEntry {
  completed: string[];
}

export type Progress = Record<string, Record<string, ProgressEntry>>;

export interface TestResult {
  id: string;
  kind: 'mc' | 'open' | 'file';
  itemId: string;
  submittedAt?: number;
  // mc
  answers?: number[];
  scorePct?: number;
  passed?: boolean;
  correctCount?: number;
  total?: number;
  // open
  answerText?: string;
  // file
  fileName?: string;
  fileSize?: number;
  fileType?: string;
  fileUrl?: string;
  // grading
  grade?: number | null;
  feedback?: string;
  gradedAt?: number;
  archived?: boolean;
  archivedAt?: number;
  /** Returned to the learner for revision (distinct from graded). */
  returned?: boolean;
  returnedAt?: number;
}

export type Results = Record<string, Record<string, TestResult>>;

export interface AppState {
  users: User[];
  modules: Module[];
  progress: Progress;
  results: Results;
}

export interface ModuleProgress {
  pct: number;
  done: number;
  total: number;
  mod: Module | null;
}
