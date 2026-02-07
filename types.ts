
export interface Flashcard {
  id: string;
  term: string;
  definition: string;
  explanation: string; // Turkish meaning/explanation
  example?: string;
  exampleTurkish?: string; // Turkish translation of the example
  imageUrl?: string;
  // Progress tracking
  status?: 'new' | 'learning' | 'mastered';
  wrongCount?: number;
  lastStudiedAt?: number;
}

export interface SessionLog {
  id: string;
  setId: string;
  mode: StudyMode;
  timestamp: number;
  duration: number; // saniye cinsinden
  correctCount: number;
  incorrectCount: number;
  totalCards: number;
}

export interface StudySet {
  id: string;
  title: string;
  description: string;
  cards: Flashcard[];
  createdAt: number;
  bestTestScore?: number;
  bestMatchTime?: number;
}

export type StudyMode = 'flashcards' | 'learn' | 'match' | 'test' | 'results';
