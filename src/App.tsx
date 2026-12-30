/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useCallback, useEffect, useState } from "react";
import {
  BookOpen,
  CalendarDays,
  Home,
  MessageSquare,
  User,
} from "lucide-react";
import type {
  ActivityItem,
  AppState,
  ChapterTopic,
  Flashcard,
  FlashcardStatus,
  NavTab,
  PendingDocumentExtraction,
  QuizAttempt,
  StudyTask,
  Subject,
  TutorMessage,
  UserProfile,
} from "./types";
import {
  addDaysISO,
  createEmptyState,
  createSampleState,
  loadAppState,
  saveAppState,
  todayISO,
  uid,
} from "./data/store";
import { checkHealth } from "./lib/api";
import { HomeView } from "./components/HomeView";
import { StudyView } from "./components/StudyView";
import { TutorView } from "./components/TutorView";
import { PlannerView } from "./components/PlannerView";
import { ProfileView } from "./components/ProfileView";
import { QuizModal } from "./components/QuizModal";
import { FlashcardsModal } from "./components/FlashcardsModal";
import { ToastBanner } from "./components/ui/Primitives";

const NAV_ITEMS: Array<{ id: NavTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: "home", label: "Home", icon: Home },
  { id: "study", label: "Study", icon: BookOpen },
  { id: "tutor", label: "AI Tutor", icon: MessageSquare },
  { id: "planner", label: "Planner", icon: CalendarDays },
  { id: "profile", label: "Profile", icon: User },
];

function pushActivity(
  list: ActivityItem[],
  kind: ActivityItem["kind"],
  summary: string
): ActivityItem[] {
  const item: ActivityItem = {
    id: uid("act"),
    kind,
    summary,
    createdAt: new Date().toISOString(),
  };
  return [item, ...list].slice(0, 30);
}

export default function App() {
  const [state, setState] = useState<AppState>(() => loadAppState());
  const [activeTab, setActiveTab] = useState<NavTab>("home");
  const [plannerSubView, setPlannerSubView] = useState<"timetable" | "progress">("timetable");
  const [selectedSubjectId, setSelectedSubjectId] = useState<string | null>(
    () => state.subjects[0]?.id || null
  );
  const [tutorSubjectId, setTutorSubjectId] = useState<string | null>(null);
  const [tutorTopicId, setTutorTopicId] = useState<string | null>(null);

  // Signals to trigger modals inside StudyView from Home quick actions
  const [openSubjectModalSignal, setOpenSubjectModalSignal] = useState(0);
  const [openUploadSignal, setOpenUploadSignal] = useState(0);

  // Practice modals (Quiz & Flashcards) accessible from anywhere
  const [practiceModal, setPracticeModal] = useState<{
    mode: "quiz" | "flashcards";
    subjectId: string;
    topicId: string;
  } | null>(null);

  // Server health check
  const [geminiConfigured, setGeminiConfigured] = useState<boolean | null>(null);

  // Toast notifications
  const [toast, setToast] = useState<{
    message: string;
    tone: "info" | "error" | "success";
  } | null>(null);

  const notify = useCallback((message: string, tone: "info" | "error" | "success" = "info") => {
    setToast({ message, tone });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 4200);
    return () => clearTimeout(t);
  }, [toast]);

  // Persist state locally whenever it changes (respecting tutor history consent)
  useEffect(() => {
    const toPersist: AppState = state.profile.tutorHistoryConsent
      ? state
      : { ...state, tutorMessages: [] };
    const result = saveAppState(toPersist);
    if (!result.ok && result.error) {
      notify(result.error, "error");
    }
  }, [state, notify]);

  useEffect(() => {
    checkHealth()
      .then((res) => setGeminiConfigured(res.geminiConfigured))
      .catch(() => setGeminiConfigured(false));
  }, []);

  // ---------- Handlers ----------

  const handleNavigate = (tab: NavTab) => {
    if (tab === "planner") setPlannerSubView("timetable");
    setActiveTab(tab);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleCreateSubject = (input: Omit<Subject, "id" | "createdAt">) => {
    const newSubj: Subject = {
      ...input,
      id: uid("subj"),
      createdAt: new Date().toISOString(),
    };
    setState((prev) => ({
      ...prev,
      profile: { ...prev.profile, isSampleData: false },
      subjects: [...prev.subjects, newSubj],
      activity: pushActivity(prev.activity, "subject", `Created subject "${newSubj.title}"`),
    }));
    setSelectedSubjectId(newSubj.id);
  };

  const handleUpdateSubject = (id: string, patch: Partial<Omit<Subject, "id" | "createdAt">>) => {
    setState((prev) => ({
      ...prev,
      subjects: prev.subjects.map((s) => (s.id === id ? { ...s, ...patch } : s)),
    }));
  };

  const handleDeleteSubject = (id: string) => {
    setState((prev) => {
      const remaining = prev.subjects.filter((s) => s.id !== id);
      if (selectedSubjectId === id) {
        setSelectedSubjectId(remaining[0]?.id || null);
      }
      return {
        ...prev,
        subjects: remaining,
        topics: prev.topics.filter((t) => t.subjectId !== id),
        sources: prev.sources.filter((s) => s.subjectId !== id),
        tasks: prev.tasks.filter((t) => t.subjectId !== id),
        flashcards: prev.flashcards.filter((c) => c.subjectId !== id),
        quizAttempts: prev.quizAttempts.filter((q) => q.subjectId !== id),
      };
    });
  };

  const handleAddTopic = (input: Omit<ChapterTopic, "id" | "createdAt" | "order">) => {
    setState((prev) => {
      const siblings = prev.topics.filter((t) => t.subjectId === input.subjectId);
      const newTopic: ChapterTopic = {
        ...input,
        id: uid("top"),
        order: siblings.length + 1,
        createdAt: new Date().toISOString(),
      };
      return {
        ...prev,
        topics: [...prev.topics, newTopic],
        activity: pushActivity(prev.activity, "topic", `Added chapter "${newTopic.title}"`),
      };
    });
  };

  const handleUpdateTopic = (id: string, patch: Partial<Omit<ChapterTopic, "id" | "createdAt">>) => {
    setState((prev) => {
      const existing = prev.topics.find((t) => t.id === id);
      const completedNow = existing && existing.status !== "completed" && patch.status === "completed";
      return {
        ...prev,
        topics: prev.topics.map((t) => (t.id === id ? { ...t, ...patch } : t)),
        activity: completedNow
          ? pushActivity(prev.activity, "topic", `Completed chapter "${existing.title}"`)
          : prev.activity,
      };
    });
  };

  const handleDeleteTopic = (id: string) => {
    setState((prev) => ({
      ...prev,
      topics: prev.topics.filter((t) => t.id !== id),
      flashcards: prev.flashcards.filter((c) => c.topicId !== id),
      tasks: prev.tasks.map((t) => (t.topicId === id ? { ...t, topicId: undefined } : t)),
    }));
  };

  const handleReorderTopic = (topicId: string, direction: "up" | "down") => {
    setState((prev) => {
      const target = prev.topics.find((t) => t.id === topicId);
      if (!target) return prev;
      const group = prev.topics
        .filter((t) => t.subjectId === target.subjectId)
        .sort((a, b) => a.order - b.order);
      const idx = group.findIndex((t) => t.id === topicId);
      const swapIdx = direction === "up" ? idx - 1 : idx + 1;
      if (swapIdx < 0 || swapIdx >= group.length) return prev;
      const newOrder = [...group];
      [newOrder[idx], newOrder[swapIdx]] = [newOrder[swapIdx], newOrder[idx]];
      const orderMap = new Map(newOrder.map((t, i) => [t.id, i + 1]));
      return {
        ...prev,
        topics: prev.topics.map((t) => (orderMap.has(t.id) ? { ...t, order: orderMap.get(t.id)! } : t)),
      };
    });
  };

  const handleSaveExtractedDocument = (
    subjectId: string,
    extraction: PendingDocumentExtraction,
    addSelectedChapters: boolean
  ) => {
    setState((prev) => {
      const sourceId = uid("src");
      const newSource = {
        id: sourceId,
        subjectId,
        fileName: extraction.fileName,
        mimeType: extraction.mimeType,
        sizeBytes: extraction.sizeBytes,
        processingStatus: (extraction.isReadable ? "processed" : "unreadable") as
          | "processed"
          | "unreadable",
        documentTitle: extraction.documentTitle,
        summary: extraction.summary,
        extractedText: extraction.extractedText,
        pagesDetected: extraction.pagesDetected,
        studyQuestions: extraction.studyQuestions,
        readabilityNote: extraction.readabilityNote || undefined,
        createdAt: new Date().toISOString(),
      };

      const existingCount = prev.topics.filter((t) => t.subjectId === subjectId).length;
      const addedTopics: ChapterTopic[] = addSelectedChapters
        ? extraction.chapters
            .filter((c) => c.selected && c.title.trim())
            .map((c, idx) => ({
              id: uid("top"),
              subjectId,
              title: c.title.trim(),
              notes: c.notes.trim(),
              order: existingCount + idx + 1,
              status: "not_started" as const,
              estimatedMinutes: c.estimatedMinutes,
              pageReference: c.pageReference.trim() || undefined,
              createdAt: new Date().toISOString(),
            }))
        : [];

      return {
        ...prev,
        profile: { ...prev.profile, isSampleData: false },
        sources: [newSource, ...prev.sources],
        topics: [...prev.topics, ...addedTopics],
        activity: pushActivity(
          prev.activity,
          "document",
          `Processed "${extraction.fileName}"${
            addedTopics.length > 0 ? ` (+${addedTopics.length} topics)` : ""
          }`
        ),
      };
    });
  };

  const handleDeleteSource = (sourceId: string) => {
    setState((prev) => ({
      ...prev,
      sources: prev.sources.filter((s) => s.id !== sourceId),
    }));
  };

  const handleToggleTask = (taskId: string) => {
    setState((prev) => {
      const target = prev.tasks.find((t) => t.id === taskId);
      if (!target) return prev;
      const nextCompleted = !target.completed;
      const nextSessions = nextCompleted
        ? [
            {
              id: uid("sess"),
              subjectId: target.subjectId,
              topicId: target.topicId,
              durationSeconds: target.durationMinutes * 60,
              startedAt: new Date().toISOString(),
            },
            ...prev.sessions,
          ]
        : prev.sessions;
      return {
        ...prev,
        tasks: prev.tasks.map((t) => (t.id === taskId ? { ...t, completed: nextCompleted } : t)),
        sessions: nextSessions,
        activity: nextCompleted
          ? pushActivity(prev.activity, "session", `Completed "${target.title}"`)
          : prev.activity,
      };
    });
  };

  const handleAddTask = (task: StudyTask) => {
    setState((prev) => ({
      ...prev,
      tasks: [...prev.tasks, task],
      activity: pushActivity(prev.activity, "planner", `Scheduled "${task.title}"`),
    }));
  };

  const handleReplaceAiTasks = (newTasks: StudyTask[], summaryNote: string) => {
    setState((prev) => ({
      ...prev,
      tasks: [...prev.tasks.filter((t) => t.completed), ...newTasks],
      activity: pushActivity(
        prev.activity,
        "planner",
        `Generated ${newTasks.length}-session study plan${summaryNote ? "" : ""}`
      ),
    }));
  };

  const handleRescheduleTask = (taskId: string, newDate: string) => {
    setState((prev) => ({
      ...prev,
      tasks: prev.tasks.map((t) => (t.id === taskId ? { ...t, dueDate: newDate } : t)),
    }));
  };

  const handleRescheduleAllOverdue = (): { moved: number; message: string } => {
    const today = todayISO();
    const cap = state.profile.dailyAvailableMinutes;
    const overdue = state.tasks.filter((t) => !t.completed && t.dueDate < today);
    if (overdue.length === 0) return { moved: 0, message: "No missed tasks to reschedule." };

    const usedByDay = new Map<string, number>();
    for (const t of state.tasks) {
      if (t.dueDate >= today) {
        usedByDay.set(t.dueDate, (usedByDay.get(t.dueDate) || 0) + t.durationMinutes);
      }
    }

    const moves = new Map<string, string>();
    for (const task of overdue) {
      let dayOffset = 0;
      while (dayOffset < 30) {
        const candidate = addDaysISO(today, dayOffset);
        const used = usedByDay.get(candidate) || 0;
        if (used + task.durationMinutes <= cap) {
          usedByDay.set(candidate, used + task.durationMinutes);
          moves.set(task.id, candidate);
          break;
        }
        dayOffset++;
      }
    }

    if (moves.size === 0) {
      return {
        moved: 0,
        message: "Upcoming days are already at your daily cap. Raise your daily limit in Profile to fit more.",
      };
    }

    setState((prev) => ({
      ...prev,
      tasks: prev.tasks.map((t) => (moves.has(t.id) ? { ...t, dueDate: moves.get(t.id)! } : t)),
      activity: pushActivity(prev.activity, "planner", `Rescheduled ${moves.size} missed task(s)`),
    }));

    return {
      moved: moves.size,
      message: `Rescheduled ${moves.size} missed ${moves.size === 1 ? "task" : "tasks"} inside your ${cap} min/day cap.`,
    };
  };

  const handleDeleteTask = (taskId: string) => {
    setState((prev) => ({
      ...prev,
      tasks: prev.tasks.filter((t) => t.id !== taskId),
    }));
  };

  const handleAddTutorMessage = (msg: TutorMessage) => {
    setState((prev) => ({
      ...prev,
      tutorMessages: [...prev.tutorMessages, msg],
    }));
  };

  const handleClearTutorHistory = () => {
    setState((prev) => ({ ...prev, tutorMessages: [] }));
  };

  const handleCompleteQuiz = (attempt: QuizAttempt) => {
    setState((prev) => ({
      ...prev,
      quizAttempts: [attempt, ...prev.quizAttempts],
      sessions: [
        {
          id: uid("sess"),
          subjectId: attempt.subjectId,
          topicId: attempt.topicId,
          durationSeconds: Math.max(120, attempt.total * 60),
          startedAt: attempt.completedAt,
        },
        ...prev.sessions,
      ],
      activity: pushActivity(
        prev.activity,
        "quiz",
        `Scored ${attempt.score}/${attempt.total} on "${attempt.title}"`
      ),
    }));
  };

  const handleAddFlashcards = (cards: Flashcard[]) => {
    setState((prev) => ({
      ...prev,
      flashcards: [...cards, ...prev.flashcards],
      activity: pushActivity(
        prev.activity,
        "flashcard",
        `Added ${cards.length} flashcard${cards.length === 1 ? "" : "s"}`
      ),
    }));
  };

  const handleUpdateCardStatus = (cardId: string, status: FlashcardStatus) => {
    setState((prev) => ({
      ...prev,
      flashcards: prev.flashcards.map((c) => (c.id === cardId ? { ...c, status } : c)),
    }));
  };

  const handleDeleteCard = (cardId: string) => {
    setState((prev) => ({
      ...prev,
      flashcards: prev.flashcards.filter((c) => c.id !== cardId),
    }));
  };

  const handleUpdateProfile = (patch: Partial<UserProfile>) => {
    setState((prev) => ({
      ...prev,
      profile: { ...prev.profile, ...patch },
    }));
  };

  const handleExportData = () => {
    const blob = new Blob([JSON.stringify(state, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `neontask-ai-backup-${todayISO()}.json`;
    a.click();
    URL.revokeObjectURL(url);
    notify("Downloaded JSON backup of your workspace.", "success");
  };

  const handleResetSampleData = () => {
    const sample = createSampleState();
    setState(sample);
    setSelectedSubjectId(sample.subjects[0]?.id || null);
  };

  const handleDeleteAllData = () => {
    const empty = createEmptyState("", state.profile.preferredLanguage);
    setState(empty);
    setSelectedSubjectId(null);
  };

  const activePracticeSubject = practiceModal
    ? state.subjects.find((s) => s.id === practiceModal.subjectId) || null
    : null;
  const activePracticeTopic = practiceModal
    ? state.topics.find((t) => t.id === practiceModal.topicId) || null
    : null;

  return (
    <div className="min-h-screen aurora-canvas text-white relative overflow-x-hidden">
      {/* Isolated ambient aurora background layer (does not affect fixed nav or flex layout) */}
      <div className="aurora-backdrop" aria-hidden="true" />

      {/* Desktop Sidebar Rail */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:fixed lg:inset-y-0 lg:left-0 bg-[#07080B]/70 backdrop-blur-2xl border-r border-white/[0.08] z-30">
        <div className="px-6 py-6">
          <button
            type="button"
            onClick={() => handleNavigate("home")}
            className="font-display text-lg font-bold tracking-tight text-white whitespace-nowrap shrink-0"
          >
            NEONTASK <span className="text-gradient-blue">AI</span>
          </button>
        </div>

        <nav className="flex-1 px-3 space-y-1.5" aria-label="Primary navigation">
          {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
            const active = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => handleNavigate(id)}
                className={`w-full min-h-[44px] px-4 py-2.5 flex items-center gap-3 text-sm font-medium transition-all whitespace-nowrap shrink-0 ${
                  active
                    ? "tab-active"
                    : "rounded-full text-zinc-400 hover:text-white hover:bg-white/[0.06]"
                }`}
              >
                <Icon className="w-[18px] h-[18px] shrink-0" />
                <span>{label}</span>
              </button>
            );
          })}
        </nav>

        <div className="px-5 py-4 border-t border-white/[0.08] space-y-1">
          <p className="text-xs font-medium text-zinc-200">Local Browser Storage</p>
          <p className="text-[11px] text-zinc-500 leading-relaxed">
            Data stays on this device until cloud sync is connected.
          </p>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="relative z-10 w-full lg:pl-64 flex flex-col min-w-0 min-h-screen">
        {/* Compact Mobile Top Header */}
        <header className="lg:hidden sticky top-0 z-30 h-[52px] px-4 flex items-center justify-between bg-[#07080B]/70 backdrop-blur-xl border-b border-white/[0.08]">
          <button
            type="button"
            onClick={() => handleNavigate("home")}
            className="font-display text-base font-bold tracking-tight text-white whitespace-nowrap shrink-0"
          >
            NEONTASK <span className="text-gradient-blue">AI</span>
          </button>
          <span className="text-[11px] text-zinc-300 truncate max-w-[140px]">
            {NAV_ITEMS.find((n) => n.id === activeTab)?.label}
          </span>
        </header>

        <main
          className={`flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 ${
            activeTab === "tutor"
              ? "pt-3 pb-[76px] lg:pt-6 lg:pb-6"
              : "pt-6 pb-24 lg:pb-10"
          }`}
        >
          {activeTab === "home" && (
            <HomeView
              state={state}
              onNavigate={handleNavigate}
              onToggleTask={handleToggleTask}
              onOpenAddSubject={() => {
                setActiveTab("study");
                setOpenSubjectModalSignal((n) => n + 1);
              }}
              onOpenUpload={() => {
                setActiveTab("study");
                setOpenUploadSignal((n) => n + 1);
              }}
              onOpenSubject={(id) => {
                setSelectedSubjectId(id);
                setActiveTab("study");
              }}
              onAskTutorAboutTopic={(sId, tId) => {
                setTutorSubjectId(sId);
                setTutorTopicId(tId);
                setActiveTab("tutor");
              }}
              onPracticeTopic={(subjectId, topicId, mode) =>
                setPracticeModal({ subjectId, topicId, mode })
              }
            />
          )}

          {activeTab === "study" && (
            <StudyView
              state={state}
              selectedSubjectId={selectedSubjectId}
              onSelectSubject={setSelectedSubjectId}
              onCreateSubject={handleCreateSubject}
              onUpdateSubject={handleUpdateSubject}
              onDeleteSubject={handleDeleteSubject}
              onAddTopic={handleAddTopic}
              onUpdateTopic={handleUpdateTopic}
              onDeleteTopic={handleDeleteTopic}
              onReorderTopic={handleReorderTopic}
              onSaveExtractedDocument={handleSaveExtractedDocument}
              onDeleteSource={handleDeleteSource}
              onAskTutor={(sId, tId) => {
                setTutorSubjectId(sId);
                setTutorTopicId(tId || null);
                setActiveTab("tutor");
              }}
              onOpenPractice={(subjectId, topicId, mode) =>
                setPracticeModal({ subjectId, topicId, mode })
              }
              openSubjectModalSignal={openSubjectModalSignal}
              openUploadSignal={openUploadSignal}
              onNotify={notify}
            />
          )}

          {activeTab === "tutor" && (
            <TutorView
              state={state}
              initialSubjectId={tutorSubjectId}
              initialTopicId={tutorTopicId}
              onAddMessage={handleAddTutorMessage}
              onClearHistory={handleClearTutorHistory}
              onOpenPractice={(subjectId, topicId, mode) =>
                setPracticeModal({ subjectId, topicId, mode })
              }
              onNotify={notify}
            />
          )}

          {activeTab === "planner" && (
            <PlannerView
              state={state}
              initialSubView={plannerSubView}
              onAddTask={handleAddTask}
              onReplaceAiTasks={handleReplaceAiTasks}
              onToggleTask={handleToggleTask}
              onRescheduleTask={handleRescheduleTask}
              onDeleteTask={handleDeleteTask}
              onUpdateDailyCap={(minutes) => handleUpdateProfile({ dailyAvailableMinutes: minutes })}
              onRescheduleAllOverdue={handleRescheduleAllOverdue}
              onOpenPractice={(subjectId, topicId, mode) =>
                setPracticeModal({ subjectId, topicId, mode })
              }
              onNotify={notify}
            />
          )}

          {activeTab === "profile" && (
            <ProfileView
              state={state}
              geminiConfigured={geminiConfigured}
              onUpdateProfile={handleUpdateProfile}
              onExportData={handleExportData}
              onResetSampleData={handleResetSampleData}
              onDeleteAllData={handleDeleteAllData}
              onNotify={notify}
            />
          )}
        </main>
      </div>

      {/* Mobile Fixed 5-Tab Bottom Navigation */}
      <nav
        aria-label="Mobile navigation"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-[#07080B]/85 backdrop-blur-2xl border-t border-white/[0.08] pb-safe"
      >
        <div className="grid grid-cols-5 h-16 items-center px-1">
          {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
            const active = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => handleNavigate(id)}
                className={`min-h-[48px] mx-0.5 rounded-2xl flex flex-col items-center justify-center gap-1 transition-all ${
                  active
                    ? "bg-blue-500/20 text-blue-300"
                    : "text-zinc-400 hover:text-white"
                }`}
                aria-current={active ? "page" : undefined}
              >
                <Icon className="w-5 h-5" />
                <span className="text-[10px] font-medium tracking-tight whitespace-nowrap">
                  {label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Practice Modals */}
      <QuizModal
        open={practiceModal?.mode === "quiz"}
        subject={activePracticeSubject}
        topic={activePracticeTopic}
        sources={state.sources}
        onClose={() => setPracticeModal(null)}
        onCompleteAttempt={handleCompleteQuiz}
      />

      <FlashcardsModal
        open={practiceModal?.mode === "flashcards"}
        subject={activePracticeSubject}
        topic={activePracticeTopic}
        sources={state.sources}
        flashcards={state.flashcards}
        onClose={() => setPracticeModal(null)}
        onAddCards={handleAddFlashcards}
        onUpdateCardStatus={handleUpdateCardStatus}
        onDeleteCard={handleDeleteCard}
        onNotify={notify}
      />

      {/* Toast Notification */}
      <ToastBanner
        message={toast?.message || null}
        tone={toast?.tone}
        onDismiss={() => setToast(null)}
      />
    </div>
  );
}
