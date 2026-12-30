export type NavTab = "home" | "study" | "tutor" | "planner" | "profile";

export type TopicStatus = "not_started" | "in_progress" | "completed";
export type PriorityLevel = "high" | "medium" | "low";
export type SessionType = "study" | "revision" | "practice";
export type FlashcardStatus = "new" | "know" | "not_sure" | "review";
export type TutorDifficulty = "Beginner" | "Intermediate" | "Exam Prep";

export interface UserProfile {
  displayName: string;
  preferredLanguage: string;
  dailyAvailableMinutes: number;
  onboardingCompleted: boolean;
  isSampleData: boolean;
  tutorHistoryConsent: boolean;
}

export interface ChapterTopic {
  id: string;
  subjectId: string;
  title: string;
  notes: string;
  order: number;
  status: TopicStatus;
  estimatedMinutes: number;
  pageReference?: string;
  createdAt: string;
}

export interface StudySource {
  id: string;
  subjectId: string;
  topicId?: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  processingStatus: "processed" | "unreadable" | "failed";
  documentTitle: string;
  summary: string;
  extractedText: string;
  pagesDetected: number;
  studyQuestions: string[];
  readabilityNote?: string;
  createdAt: string;
}

export interface Subject {
  id: string;
  title: string;
  color: string; // hex accent
  examDate?: string; // YYYY-MM-DD
  description: string;
  createdAt: string;
}

export interface StudyTask {
  id: string;
  subjectId: string;
  topicId?: string;
  title: string;
  dueDate: string; // YYYY-MM-DD
  durationMinutes: number;
  sessionType: SessionType;
  priority: PriorityLevel;
  completed: boolean;
  createdAt: string;
}

export interface QuizQuestion {
  id: string;
  type: "multiple_choice" | "true_false";
  prompt: string;
  options: string[];
  correctAnswer: string;
  explanation: string;
  difficulty: "Easy" | "Medium" | "Hard";
}

export interface QuizAttempt {
  id: string;
  subjectId: string;
  topicId: string;
  title: string;
  questions: QuizQuestion[];
  userAnswers: Record<string, string>;
  score: number;
  total: number;
  completedAt: string;
}

export interface Flashcard {
  id: string;
  subjectId: string;
  topicId: string;
  front: string;
  back: string;
  hint?: string;
  status: FlashcardStatus;
  createdAt: string;
}

export interface TutorMessage {
  id: string;
  role: "user" | "assistant";
  text: string;
  subjectId?: string;
  topicId?: string;
  imagePreviewUrl?: string; // transient or small data URL
  groundingStatus?: "from_source" | "mixed" | "general_knowledge" | "needs_clarification";
  referencedSources?: string[];
  followUps?: string[];
  createdAt: string;
}

export interface StudySessionLog {
  id: string;
  subjectId: string;
  topicId?: string;
  durationSeconds: number;
  startedAt: string;
}

export interface ActivityItem {
  id: string;
  kind: "topic" | "document" | "quiz" | "flashcard" | "planner" | "session" | "subject";
  summary: string;
  createdAt: string;
}

export interface AppState {
  profile: UserProfile;
  subjects: Subject[];
  topics: ChapterTopic[];
  sources: StudySource[];
  tasks: StudyTask[];
  quizAttempts: QuizAttempt[];
  flashcards: Flashcard[];
  tutorMessages: TutorMessage[];
  sessions: StudySessionLog[];
  activity: ActivityItem[];
}

export interface PendingDocumentExtraction {
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  isReadable: boolean;
  readabilityNote: string;
  documentTitle: string;
  summary: string;
  extractedText: string;
  pagesDetected: number;
  chapters: Array<{
    selected: boolean;
    title: string;
    notes: string;
    estimatedMinutes: number;
    pageReference: string;
  }>;
  studyQuestions: string[];
}

export const SUBJECT_COLORS = [
  "#60A5FA", // luminous royal blue
  "#818CF8", // periwinkle indigo
  "#38BDF8", // ice sky
  "#34D399", // emerald
  "#A78BFA", // soft violet
  "#FB7185", // rose
];

export const LANGUAGES = [
  "English",
  "Spanish",
  "French",
  "German",
  "Hindi",
  "Japanese",
  "Arabic",
  "Portuguese",
  "Mandarin Chinese",
  "Korean",
];
