import React from "react";
import {
  ArrowRight,
  BookOpen,
  Check,
  ChevronRight,
  FileUp,
  MessageSquare,
  Plus,
} from "lucide-react";
import type { AppState, ChapterTopic, NavTab, Subject } from "../types";
import {
  daysUntil,
  formatShortDate,
  getSubjectProgress,
  todayISO,
} from "../data/store";
import { EmptyState, ProgressRing } from "./ui/Primitives";

interface HomeViewProps {
  state: AppState;
  onNavigate: (tab: NavTab) => void;
  onToggleTask: (taskId: string) => void;
  onOpenAddSubject: () => void;
  onOpenUpload: () => void;
  onOpenSubject: (subjectId: string) => void;
  onAskTutorAboutTopic: (subjectId: string, topicId: string) => void;
  onPracticeTopic: (subjectId: string, topicId: string, mode: "quiz" | "flashcards") => void;
}

export const HomeView: React.FC<HomeViewProps> = ({
  state,
  onNavigate,
  onToggleTask,
  onOpenAddSubject,
  onOpenUpload,
  onOpenSubject,
  onAskTutorAboutTopic,
  onPracticeTopic,
}) => {
  const today = todayISO();
  const todayTasks = state.tasks
    .filter((t) => t.dueDate === today)
    .sort((a, b) => Number(a.completed) - Number(b.completed));

  const completedToday = todayTasks.filter((t) => t.completed).length;

  const upcomingExams = state.subjects
    .filter((s) => s.examDate)
    .map((s) => ({ subject: s, days: daysUntil(s.examDate) }))
    .filter((x): x is { subject: Subject; days: number } => x.days !== null && x.days >= 0)
    .sort((a, b) => a.days - b.days);

  const nextExam = upcomingExams[0];

  const continueTopic: ChapterTopic | undefined =
    state.topics.find((t) => t.status === "in_progress") ||
    state.topics.find((t) => t.status === "not_started") ||
    state.topics[0];

  const continueSubject = continueTopic
    ? state.subjects.find((s) => s.id === continueTopic.subjectId)
    : undefined;

  const greetingName = state.profile.displayName.trim();
  const hour = new Date().getHours();
  const timeGreeting = hour < 12 ? "Morning" : hour < 18 ? "Afternoon" : "Evening";

  const doneChapters = state.topics.filter((t) => t.status === "completed").length;

  return (
    <div className="space-y-6 animate-view-in">
      {/* Compact Header */}
      <section className="animate-stagger-1 flex items-center justify-between gap-3 pt-1">
        <div className="min-w-0">
          <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-white truncate">
            {timeGreeting}
            {greetingName ? (
              <>
                , <span className="text-gradient-blue">{greetingName}</span>
              </>
            ) : null}
          </h1>
        </div>
        <button
          type="button"
          onClick={onOpenAddSubject}
          className="btn-royal h-10 px-4 text-xs sm:text-sm inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4" />
          Add
        </button>
      </section>

      {/* Quick Action Row — 3 clean icon tiles, zero text clutter */}
      <section className="animate-stagger-1 grid grid-cols-3 gap-2.5 sm:gap-3">
        <button
          type="button"
          onClick={() => onNavigate("tutor")}
          className="glass-card glass-card-hover rounded-2xl py-3.5 px-3 flex flex-col sm:flex-row items-center justify-center gap-2 text-xs font-medium text-white"
        >
          <MessageSquare className="w-4 h-4 text-blue-300 shrink-0" />
          <span className="whitespace-nowrap">AI Tutor</span>
        </button>
        <button
          type="button"
          onClick={onOpenUpload}
          className="glass-card glass-card-hover rounded-2xl py-3.5 px-3 flex flex-col sm:flex-row items-center justify-center gap-2 text-xs font-medium text-white"
        >
          <FileUp className="w-4 h-4 text-blue-300 shrink-0" />
          <span className="whitespace-nowrap">Upload</span>
        </button>
        <button
          type="button"
          onClick={() =>
            continueSubject && continueTopic
              ? onPracticeTopic(continueSubject.id, continueTopic.id, "quiz")
              : onNavigate("study")
          }
          className="glass-card glass-card-hover rounded-2xl py-3.5 px-3 flex flex-col sm:flex-row items-center justify-center gap-2 text-xs font-medium text-white"
        >
          <BookOpen className="w-4 h-4 text-blue-300 shrink-0" />
          <span className="whitespace-nowrap">Quiz</span>
        </button>
      </section>

      {/* Clean 3-Stat Glance Strip */}
      <section className="animate-stagger-2 grid grid-cols-3 gap-2.5 sm:gap-4">
        <button
          type="button"
          onClick={() => onNavigate("planner")}
          className="glass-card rounded-2xl p-3.5 sm:p-5 text-left"
        >
          <p className="text-xl sm:text-2xl font-mono font-semibold tabular-nums text-white">
            {completedToday}/{todayTasks.length}
          </p>
          <p className="text-[11px] sm:text-xs text-zinc-400 mt-0.5">Today</p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate("study")}
          className="glass-card rounded-2xl p-3.5 sm:p-5 text-left"
        >
          <p className="text-xl sm:text-2xl font-mono font-semibold tabular-nums text-white">
            {doneChapters}/{state.topics.length}
          </p>
          <p className="text-[11px] sm:text-xs text-zinc-400 mt-0.5">Chapters</p>
        </button>

        <button
          type="button"
          onClick={() =>
            nextExam ? onOpenSubject(nextExam.subject.id) : onNavigate("planner")
          }
          className="glass-card rounded-2xl p-3.5 sm:p-5 text-left"
        >
          <p className="text-xl sm:text-2xl font-mono font-semibold tabular-nums text-blue-300">
            {nextExam ? (nextExam.days === 0 ? "Now" : `${nextExam.days}d`) : "—"}
          </p>
          <p className="text-[11px] sm:text-xs text-zinc-400 mt-0.5 truncate">
            {nextExam ? "Next exam" : "No exam"}
          </p>
        </button>
      </section>

      {/* Main Split: Continue Hero + Today's Tasks */}
      <section className="animate-stagger-3 grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        <div className="lg:col-span-6 flex flex-col">
          {continueTopic && continueSubject ? (
            <div className="flex-1 glass-hero rounded-3xl p-5 sm:p-6 flex flex-col justify-between gap-6">
              <div className="space-y-2">
                <p className="text-xs font-medium text-blue-300">{continueSubject.title}</p>
                <h2 className="text-xl sm:text-2xl font-semibold text-white leading-snug line-clamp-2">
                  {continueTopic.title}
                </h2>
              </div>

              <div className="flex items-center justify-between gap-3">
                <span className="text-xs font-mono text-zinc-400 tabular-nums">
                  {continueTopic.estimatedMinutes} min
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onPracticeTopic(continueSubject.id, continueTopic.id, "flashcards")}
                    className="btn-glass h-10 px-4 text-xs font-medium whitespace-nowrap shrink-0"
                  >
                    Cards
                  </button>
                  <button
                    type="button"
                    onClick={() => onAskTutorAboutTopic(continueSubject.id, continueTopic.id)}
                    className="btn-royal h-10 px-5 text-xs inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
                  >
                    Continue
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <EmptyState
              icon={<BookOpen className="w-5 h-5" />}
              title="No subjects yet"
              description="Add a subject to begin."
              actionLabel="Add Subject"
              onAction={onOpenAddSubject}
            />
          )}
        </div>

        {/* Today's Tasks — ultra-clean single-line rows */}
        <div className="lg:col-span-6 glass-card rounded-3xl p-5 sm:p-6">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-base font-semibold text-white">Today</h2>
            <button
              type="button"
              onClick={() => onNavigate("planner")}
              className="p-1.5 -mr-1.5 rounded-full text-zinc-400 hover:text-white hover:bg-white/[0.06]"
              aria-label="Open planner"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          {todayTasks.length === 0 ? (
            <p className="py-5 text-sm text-zinc-400">No tasks today.</p>
          ) : (
            <div className="divide-y divide-white/[0.08]">
              {todayTasks.slice(0, 4).map((task) => (
                <button
                  key={task.id}
                  type="button"
                  onClick={() => onToggleTask(task.id)}
                  className="w-full py-3.5 flex items-center justify-between gap-3 text-left hover:bg-white/[0.03] -mx-2 px-2 rounded-xl transition-colors"
                >
                  <p
                    className={`text-sm font-medium truncate flex-1 ${
                      task.completed ? "line-through text-zinc-500" : "text-white"
                    }`}
                  >
                    {task.title}
                  </p>
                  <div className="flex items-center gap-3 shrink-0">
                    <span className="text-xs font-mono text-zinc-500 tabular-nums">
                      {task.durationMinutes}m
                    </span>
                    <span
                      className={`w-6 h-6 rounded-full flex items-center justify-center transition-all duration-200 ${
                        task.completed
                          ? "bg-white text-black animate-check-pop"
                          : "border border-white/25 text-transparent"
                      }`}
                    >
                      <Check className="w-3.5 h-3.5 stroke-[2.5]" />
                    </span>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Subjects Compact Grid */}
      {state.subjects.length > 0 && (
        <section className="animate-stagger-4 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-white">Subjects</h2>
            <button
              type="button"
              onClick={() => onNavigate("study")}
              className="p-1.5 -mr-1.5 rounded-full text-zinc-400 hover:text-white hover:bg-white/[0.06]"
              aria-label="Open study"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {state.subjects.map((subject) => {
              const prog = getSubjectProgress(subject, state.topics);
              return (
                <button
                  key={subject.id}
                  type="button"
                  onClick={() => onOpenSubject(subject.id)}
                  className="glass-card glass-card-hover rounded-2xl p-4 flex items-center justify-between gap-3 text-left"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-white truncate">{subject.title}</p>
                    <p className="text-xs text-zinc-400 mt-0.5 tabular-nums">
                      {prog.completed}/{prog.total} done
                      {subject.examDate ? ` · ${formatShortDate(subject.examDate)}` : ""}
                    </p>
                  </div>
                  <ProgressRing percent={prog.percent} size={46} strokeWidth={4} color="#60A5FA" />
                </button>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
};
