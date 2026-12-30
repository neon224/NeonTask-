import type {
  PendingDocumentExtraction,
  PriorityLevel,
  QuizQuestion,
  SessionType,
  TutorDifficulty,
} from "../types";

export interface HealthResponse {
  ok: boolean;
  geminiConfigured: boolean;
  storageMode: string;
}

async function postJson<T>(url: string, body: Record<string, unknown>): Promise<T> {
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  let payload: Record<string, unknown> = {};
  try {
    payload = (await res.json()) as Record<string, unknown>;
  } catch {
    // Non-JSON upstream error
  }
  if (!res.ok) {
    const message =
      typeof payload.error === "string" && payload.error.trim()
        ? payload.error
        : `Request failed with status ${res.status}.`;
    throw new Error(message);
  }
  return payload as T;
}

export async function checkHealth(): Promise<HealthResponse> {
  const res = await fetch("/api/health");
  if (!res.ok) {
    throw new Error("Could not reach the NEONTASK AI server.");
  }
  return (await res.json()) as HealthResponse;
}

export async function processStudyDocument(params: {
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  base64Data?: string;
  textContent?: string;
  subjectName?: string;
}): Promise<PendingDocumentExtraction> {
  const data = await postJson<{
    isReadable: boolean;
    readabilityNote: string;
    documentTitle: string;
    summary: string;
    extractedText: string;
    pagesDetected: number;
    chapters: Array<{
      title: string;
      notes: string;
      estimatedMinutes: number;
      pageReference: string;
    }>;
    studyQuestions: string[];
  }>("/api/ai/process-document", params);

  return {
    fileName: params.fileName,
    mimeType: params.mimeType,
    sizeBytes: params.sizeBytes,
    ...data,
    chapters: (data.chapters || []).map((ch) => ({
      ...ch,
      selected: true,
    })),
  };
}

export async function askAiTutor(params: {
  message: string;
  history: Array<{ role: "user" | "assistant"; text: string }>;
  subjectName: string;
  chapterTitle?: string;
  difficulty: TutorDifficulty;
  language: string;
  useSourceGrounding: boolean;
  sources: Array<{ fileName: string; extractedText: string; pagesDetected: number }>;
  imageAttachment?: { mimeType: string; base64Data: string };
}): Promise<{
  answer: string;
  groundingStatus: "from_source" | "mixed" | "general_knowledge" | "needs_clarification";
  referencedSources: string[];
  followUps: string[];
}> {
  return postJson("/api/ai/tutor", params);
}

export async function generateQuiz(params: {
  subjectName: string;
  chapterTitle: string;
  chapterNotes?: string;
  sourceText?: string;
  difficulty: "Easy" | "Medium" | "Hard";
  questionCount: number;
  questionType: "mixed" | "mcq" | "true_false";
}): Promise<{
  title: string;
  questions: Array<Omit<QuizQuestion, "id">>;
  validatedCount: number;
}> {
  return postJson("/api/ai/quiz", params);
}

export async function generateFlashcards(params: {
  subjectName: string;
  chapterTitle: string;
  chapterNotes?: string;
  sourceText?: string;
  count: number;
}): Promise<{
  cards: Array<{ front: string; back: string; hint: string }>;
}> {
  return postJson("/api/ai/flashcards", params);
}

export async function generateStudyPlan(params: {
  startDate: string;
  examDate: string;
  dailyAvailableMinutes: number;
  pendingTopics: Array<{
    topicId: string;
    subjectId: string;
    subjectName: string;
    title: string;
    estimatedMinutes: number;
  }>;
  focusNote?: string;
}): Promise<{
  strategySummary: string;
  tradeOffNote: string;
  fitsInSchedule: boolean;
  overflowMinutes: number;
  totalAvailableMinutes: number;
  totalRequiredMinutes: number;
  dailyAvailableMinutes: number;
  tasks: Array<{
    title: string;
    subjectId: string;
    topicId: string;
    dueDate: string;
    durationMinutes: number;
    sessionType: SessionType;
    priority: PriorityLevel;
  }>;
}> {
  return postJson("/api/ai/planner", params);
}

export function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result || "");
      const idx = result.indexOf(",");
      resolve(idx >= 0 ? result.slice(idx + 1) : result);
    };
    reader.onerror = () => reject(new Error("Could not read the selected file."));
    reader.readAsDataURL(file);
  });
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}
