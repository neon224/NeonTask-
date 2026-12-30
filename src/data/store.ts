import { AppState, ChapterTopic, QuizAttempt, Subject } from "../types";

export const STORAGE_KEY = "neontask_ai_state_v1";

export function uid(prefix = "id"): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

export function todayISO(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function addDaysISO(baseISO: string, days: number): string {
  const d = new Date(baseISO + "T12:00:00");
  d.setDate(d.getDate() + days);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function daysUntil(dateISO?: string): number | null {
  if (!dateISO) return null;
  const now = new Date(todayISO() + "T00:00:00").getTime();
  const target = new Date(dateISO + "T00:00:00").getTime();
  if (Number.isNaN(target)) return null;
  return Math.round((target - now) / 86_400_000);
}

export function formatShortDate(dateISO?: string): string {
  if (!dateISO) return "";
  const d = new Date(dateISO + "T12:00:00");
  if (Number.isNaN(d.getTime())) return dateISO;
  return d.toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

export function formatRelativeTime(iso: string): string {
  const diffSec = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 1000));
  if (diffSec < 60) return "Just now";
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)}m ago`;
  if (diffSec < 86400) return `${Math.floor(diffSec / 3600)}h ago`;
  const days = Math.floor(diffSec / 86400);
  if (days === 1) return "Yesterday";
  return `${days}d ago`;
}

export function createSampleState(): AppState {
  const today = todayISO();
  const now = new Date().toISOString();
  const physId = "subj_physics";
  const calcId = "subj_calculus";
  const bioId = "subj_biology";

  return {
    profile: {
      displayName: "Alex",
      preferredLanguage: "English",
      dailyAvailableMinutes: 120,
      onboardingCompleted: true,
      isSampleData: true,
      tutorHistoryConsent: true,
    },
    subjects: [
      {
        id: physId,
        title: "Applied Physics",
        color: "#60A5FA",
        examDate: addDaysISO(today, 9),
        description: "Mechanics, waves, thermodynamics, and introductory electromagnetism.",
        createdAt: now,
      },
      {
        id: calcId,
        title: "Calculus II",
        color: "#38BDF8",
        examDate: addDaysISO(today, 14),
        description: "Integration techniques, improper integrals, and infinite series.",
        createdAt: now,
      },
      {
        id: bioId,
        title: "Cellular Biology",
        color: "#34D399",
        examDate: addDaysISO(today, 21),
        description: "Membrane transport, ATP synthesis, and genetic transcription.",
        createdAt: now,
      },
    ],
    topics: [
      {
        id: "top_kinematics",
        subjectId: physId,
        title: "Chapter 1: Kinematics & Projectile Motion",
        notes: "v = u + at, s = ut + 1/2at², horizontal and vertical independence.",
        order: 1,
        status: "completed",
        estimatedMinutes: 35,
        pageReference: "p. 1–18",
        createdAt: now,
      },
      {
        id: "top_newton",
        subjectId: physId,
        title: "Chapter 2: Newton's Laws & Friction",
        notes: "Free-body diagrams, static vs kinetic friction (f = μN), inclined planes.",
        order: 2,
        status: "in_progress",
        estimatedMinutes: 45,
        pageReference: "p. 19–42",
        createdAt: now,
      },
      {
        id: "top_energy",
        subjectId: physId,
        title: "Chapter 3: Work, Energy & Momentum",
        notes: "Kinetic & potential energy conservation, elastic vs inelastic collisions.",
        order: 3,
        status: "not_started",
        estimatedMinutes: 50,
        createdAt: now,
      },
      {
        id: "top_parts",
        subjectId: calcId,
        title: "Integration by Parts",
        notes: "∫u dv = uv − ∫v du. Remember LIATE ordering heuristic.",
        order: 1,
        status: "completed",
        estimatedMinutes: 40,
        createdAt: now,
      },
      {
        id: "top_series",
        subjectId: calcId,
        title: "Convergence Tests for Series",
        notes: "Ratio test, root test, alternating series test, and p-series.",
        order: 2,
        status: "in_progress",
        estimatedMinutes: 55,
        createdAt: now,
      },
      {
        id: "top_membrane",
        subjectId: bioId,
        title: "Membrane Transport & Osmosis",
        notes: "Passive diffusion, facilitated channels, sodium-potassium pump.",
        order: 1,
        status: "completed",
        estimatedMinutes: 30,
        createdAt: now,
      },
      {
        id: "top_respiration",
        subjectId: bioId,
        title: "Cellular Respiration & ATP",
        notes: "Glycolysis, Krebs cycle, electron transport chain yield.",
        order: 2,
        status: "not_started",
        estimatedMinutes: 45,
        createdAt: now,
      },
    ],
    sources: [
      {
        id: "src_phys_sample",
        subjectId: physId,
        topicId: "top_newton",
        fileName: "Sample_Force_Notes.txt",
        mimeType: "text/plain",
        sizeBytes: 1240,
        processingStatus: "processed",
        documentTitle: "Forces & Friction Quick Notes (Sample)",
        summary:
          "Summarizes Newton's three laws, free-body diagram conventions, and the difference between static friction (f_s <= μ_s N) and kinetic friction (f_k = μ_k N) on horizontal and inclined surfaces.",
        extractedText:
          "Newton's Second Law: F_net = m * a. Always draw a free-body diagram isolating the object before projecting forces onto axes.\nStatic Friction: f_s <= μ_s * N prevents motion up to its maximum value.\nKinetic Friction: f_k = μ_k * N opposes relative sliding motion. Typically μ_k < μ_s.\nOn an incline of angle θ: Normal force N = m * g * cos(θ), parallel gravity component = m * g * sin(θ).",
        pagesDetected: 0,
        studyQuestions: [
          "Why is the coefficient of static friction typically greater than kinetic friction?",
          "How do you resolve gravitational force on a 30° inclined plane?",
          "If net force is zero, must an object be completely at rest?",
        ],
        createdAt: now,
      },
    ],
    tasks: [
      {
        id: "task_1",
        subjectId: physId,
        topicId: "top_newton",
        title: "Practice 5 inclined-plane free-body problems",
        dueDate: today,
        durationMinutes: 40,
        sessionType: "practice",
        priority: "high",
        completed: false,
        createdAt: now,
      },
      {
        id: "task_2",
        subjectId: calcId,
        topicId: "top_series",
        title: "Review Ratio Test convergence conditions",
        dueDate: today,
        durationMinutes: 35,
        sessionType: "study",
        priority: "medium",
        completed: false,
        createdAt: now,
      },
      {
        id: "task_3",
        subjectId: bioId,
        topicId: "top_membrane",
        title: "Quick flashcard recall: Membrane Transport",
        dueDate: today,
        durationMinutes: 20,
        sessionType: "revision",
        priority: "low",
        completed: true,
        createdAt: now,
      },
      {
        id: "task_4",
        subjectId: physId,
        topicId: "top_energy",
        title: "Read Chapter 3: Work & Energy overview",
        dueDate: addDaysISO(today, 1),
        durationMinutes: 45,
        sessionType: "study",
        priority: "high",
        completed: false,
        createdAt: now,
      },
    ],
    quizAttempts: [
      {
        id: "qa_sample_1",
        subjectId: physId,
        topicId: "top_kinematics",
        title: "Kinematics Check-In (Sample)",
        questions: [
          {
            id: "q1",
            type: "multiple_choice",
            prompt: "In ideal projectile motion (ignoring air resistance), what happens to the horizontal velocity component?",
            options: [
              "It remains constant",
              "It decreases linearly to zero at peak",
              "It increases by 9.8 m/s every second",
              "It reverses direction after peak",
            ],
            correctAnswer: "It remains constant",
            explanation: "With no horizontal net force when air resistance is neglected, horizontal acceleration is zero, so vx remains constant.",
            difficulty: "Easy",
          },
          {
            id: "q2",
            type: "true_false",
            prompt: "At the highest point of a projectile's trajectory, both vertical and horizontal velocities are zero.",
            options: ["True", "False"],
            correctAnswer: "False",
            explanation: "Only the vertical velocity component (vy) reaches zero at the peak; the horizontal component (vx) remains constant.",
            difficulty: "Easy",
          },
        ],
        userAnswers: {
          q1: "It remains constant",
          q2: "False",
        },
        score: 2,
        total: 2,
        completedAt: new Date(Date.now() - 86_400_000).toISOString(),
      },
    ],
    flashcards: [
      {
        id: "fc_1",
        subjectId: physId,
        topicId: "top_newton",
        front: "State Newton's Second Law and its SI units.",
        back: "Net force equals mass times acceleration: F_net = m · a. Force is measured in Newtons (1 N = 1 kg·m/s²).",
        hint: "Think about force, mass, and acceleration.",
        status: "review",
        createdAt: now,
      },
      {
        id: "fc_2",
        subjectId: physId,
        topicId: "top_newton",
        front: "What is the normal force on a block of mass m resting on a frictionless incline of angle θ?",
        back: "N = m · g · cos(θ), perpendicular to the surface of the incline.",
        hint: "Use the perpendicular component of weight.",
        status: "new",
        createdAt: now,
      },
      {
        id: "fc_3",
        subjectId: calcId,
        topicId: "top_parts",
        front: "Write the formula for Integration by Parts.",
        back: "∫ u dv = u · v − ∫ v du. Pick u using LIATE (Logarithmic, Inverse trig, Algebraic, Trig, Exponential).",
        hint: "Derived from the product rule.",
        status: "know",
        createdAt: now,
      },
      {
        id: "fc_4",
        subjectId: bioId,
        topicId: "top_membrane",
        front: "How does active transport differ from facilitated diffusion?",
        back: "Active transport moves solutes against their concentration gradient using cellular energy (ATP), while facilitated diffusion moves solutes down the gradient passively via transport proteins.",
        status: "know",
        createdAt: now,
      },
    ],
    tutorMessages: [],
    sessions: [
      {
        id: "sess_1",
        subjectId: physId,
        topicId: "top_kinematics",
        durationSeconds: 1800,
        startedAt: new Date(Date.now() - 86_400_000 * 2).toISOString(),
      },
      {
        id: "sess_2",
        subjectId: calcId,
        topicId: "top_parts",
        durationSeconds: 1500,
        startedAt: new Date(Date.now() - 86_400_000).toISOString(),
      },
    ],
    activity: [
      {
        id: "act_1",
        kind: "quiz",
        summary: "Scored 2/2 on Kinematics Check-In (Sample)",
        createdAt: new Date(Date.now() - 86_400_000).toISOString(),
      },
      {
        id: "act_2",
        kind: "document",
        summary: "Loaded sample notes: Sample_Force_Notes.txt",
        createdAt: now,
      },
    ],
  };
}

export function createEmptyState(displayName = "", preferredLanguage = "English"): AppState {
  return {
    profile: {
      displayName,
      preferredLanguage,
      dailyAvailableMinutes: 90,
      onboardingCompleted: true,
      isSampleData: false,
      tutorHistoryConsent: true,
    },
    subjects: [],
    topics: [],
    sources: [],
    tasks: [],
    quizAttempts: [],
    flashcards: [],
    tutorMessages: [],
    sessions: [],
    activity: [],
  };
}

export function loadAppState(): AppState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return createSampleState();
    const parsed = JSON.parse(raw) as Partial<AppState>;
    if (!parsed || typeof parsed !== "object" || !parsed.profile) {
      return createSampleState();
    }
    return {
      profile: {
        displayName: parsed.profile.displayName ?? "",
        preferredLanguage: parsed.profile.preferredLanguage ?? "English",
        dailyAvailableMinutes: Number(parsed.profile.dailyAvailableMinutes) || 120,
        onboardingCompleted: true,
        isSampleData: Boolean(parsed.profile.isSampleData),
        tutorHistoryConsent: parsed.profile.tutorHistoryConsent ?? true,
      },
      subjects: Array.isArray(parsed.subjects) ? parsed.subjects : [],
      topics: Array.isArray(parsed.topics) ? parsed.topics : [],
      sources: Array.isArray(parsed.sources) ? parsed.sources : [],
      tasks: Array.isArray(parsed.tasks) ? parsed.tasks : [],
      quizAttempts: Array.isArray(parsed.quizAttempts) ? parsed.quizAttempts : [],
      flashcards: Array.isArray(parsed.flashcards) ? parsed.flashcards : [],
      tutorMessages: Array.isArray(parsed.tutorMessages) ? parsed.tutorMessages : [],
      sessions: Array.isArray(parsed.sessions) ? parsed.sessions : [],
      activity: Array.isArray(parsed.activity) ? parsed.activity : [],
    };
  } catch {
    return createSampleState();
  }
}

export function saveAppState(state: AppState): { ok: boolean; error?: string } {
  try {
    // Strip heavy base64 image previews from persisted tutor messages if needed
    const safeState: AppState = {
      ...state,
      tutorMessages: state.tutorMessages.slice(-40).map((m) => ({
        ...m,
        imagePreviewUrl: undefined,
      })),
      activity: state.activity.slice(0, 30),
    };
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(safeState));
    return { ok: true };
  } catch {
    return {
      ok: false,
      error: "Browser storage is full. Try deleting older documents or quiz history in Profile.",
    };
  }
}

/**
 * Estimates topic confidence strictly as an estimate from completion, flashcards, and quiz attempts.
 * Never claims a student is "weak" based on a single wrong answer.
 */
export function estimateTopicMastery(
  topic: ChapterTopic,
  attempts: QuizAttempt[],
  flashcardStatuses: string[]
): { percent: number; label: string; sampleSize: number } {
  const topicAttempts = attempts.filter((a) => a.topicId === topic.id);
  const totalQ = topicAttempts.reduce((sum, a) => sum + a.total, 0);
  const correctQ = topicAttempts.reduce((sum, a) => sum + a.score, 0);

  let weightSum = 0;
  let scoreSum = 0;

  // Completion status baseline
  const statusVal = topic.status === "completed" ? 0.75 : topic.status === "in_progress" ? 0.4 : 0.05;
  scoreSum += statusVal * 0.4;
  weightSum += 0.4;

  if (totalQ > 0) {
    // Gently damp single-question evidence
    const qWeight = totalQ >= 4 ? 0.4 : 0.2;
    scoreSum += (correctQ / totalQ) * qWeight;
    weightSum += qWeight;
  }

  if (flashcardStatuses.length > 0) {
    const known = flashcardStatuses.filter((s) => s === "know").length;
    const unsure = flashcardStatuses.filter((s) => s === "not_sure").length;
    const fcRatio = (known + unsure * 0.5) / flashcardStatuses.length;
    scoreSum += fcRatio * 0.2;
    weightSum += 0.2;
  }

  const percent = Math.round((scoreSum / (weightSum || 1)) * 100);
  const sampleSize = totalQ + flashcardStatuses.length;

  let label = "Early estimate";
  if (sampleSize === 0 && topic.status === "not_started") label = "Not started";
  else if (sampleSize < 3) label = "Needs more practice data";
  else if (percent >= 80) label = "Strong estimate";
  else if (percent >= 55) label = "Building estimate";
  else label = "Worth reviewing";

  return { percent, label, sampleSize };
}

export function getSubjectProgress(subject: Subject, topics: ChapterTopic[]) {
  const list = topics.filter((t) => t.subjectId === subject.id);
  const completed = list.filter((t) => t.status === "completed").length;
  const inProgress = list.filter((t) => t.status === "in_progress").length;
  const total = list.length;
  const percent = total === 0 ? 0 : Math.round(((completed + inProgress * 0.35) / total) * 100);
  return { total, completed, inProgress, pending: total - completed, percent };
}
