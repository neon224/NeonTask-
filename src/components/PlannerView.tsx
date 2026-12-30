import React, { useMemo, useState } from "react";
import {
  AlertCircle,
  CalendarClock,
  CheckCircle2,
  Circle,
  Loader2,
  Plus,
  Trash2,
  Wand2,
} from "lucide-react";
import type {
  AppState,
  PriorityLevel,
  SessionType,
  StudyTask,
} from "../types";
import { addDaysISO, formatShortDate, todayISO, uid } from "../data/store";
import { generateStudyPlan } from "../lib/api";
import { EmptyState, Modal } from "./ui/Primitives";
import { ProgressPanel } from "./ProgressPanel";

interface PlannerViewProps {
  state: AppState;
  initialSubView?: "timetable" | "progress";
  onAddTask: (task: StudyTask) => void;
  onReplaceAiTasks: (newTasks: StudyTask[], summaryNote: string) => void;
  onToggleTask: (taskId: string) => void;
  onRescheduleTask: (taskId: string, newDate: string) => void;
  onDeleteTask: (taskId: string) => void;
  onUpdateDailyCap: (minutes: number) => void;
  onRescheduleAllOverdue: () => { moved: number; message: string };
  onOpenPractice: (subjectId: string, topicId: string, mode: "quiz" | "flashcards") => void;
  onNotify: (msg: string, tone?: "info" | "error" | "success") => void;
}

export const PlannerView: React.FC<PlannerViewProps> = ({
  state,
  initialSubView = "timetable",
  onAddTask,
  onReplaceAiTasks,
  onToggleTask,
  onRescheduleTask,
  onDeleteTask,
  onUpdateDailyCap,
  onRescheduleAllOverdue,
  onOpenPractice,
  onNotify,
}) => {
  const [subView, setSubView] = useState<"timetable" | "progress">(initialSubView);
  const today = todayISO();

  React.useEffect(() => {
    setSubView(initialSubView);
  }, [initialSubView]);

  // AI generator controls
  const nearestExam = useMemo(() => {
    const future = state.subjects
      .map((s) => s.examDate)
      .filter((d): d is string => Boolean(d && d >= today))
      .sort();
    return future[0] || addDaysISO(today, 7);
  }, [state.subjects, today]);

  const [examDate, setExamDate] = useState(nearestExam);
  const [dailyCap, setDailyCap] = useState(state.profile.dailyAvailableMinutes);
  const [selectedSubjectIds, setSelectedSubjectIds] = useState<string[]>(
    state.subjects.map((s) => s.id)
  );
  const [focusNote, setFocusNote] = useState("");
  const [generating, setGenerating] = useState(false);
  const [planError, setPlanError] = useState<string | null>(null);
  const [planSummary, setPlanSummary] = useState<{
    strategySummary: string;
    tradeOffNote: string;
    fitsInSchedule: boolean;
  } | null>(null);

  // Manual task modal
  const [taskModalOpen, setTaskModalOpen] = useState(false);
  const [tTitle, setTTitle] = useState("");
  const [tSubjectId, setTSubjectId] = useState(state.subjects[0]?.id || "");
  const [tDate, setTDate] = useState(today);
  const [tMinutes, setTMinutes] = useState(30);
  const [tType, setTType] = useState<SessionType>("study");
  const [tPriority, setTPriority] = useState<PriorityLevel>("medium");

  React.useEffect(() => {
    setDailyCap(state.profile.dailyAvailableMinutes);
  }, [state.profile.dailyAvailableMinutes]);

  const subjectMap = useMemo(
    () => new Map(state.subjects.map((s) => [s.id, s])),
    [state.subjects]
  );

  const overdueTasks = state.tasks.filter((t) => !t.completed && t.dueDate < today);

  // Group tasks by date
  const groupedDates = useMemo(() => {
    const map = new Map<string, StudyTask[]>();
    for (const task of state.tasks) {
      if (!map.has(task.dueDate)) map.set(task.dueDate, []);
      map.get(task.dueDate)!.push(task);
    }
    return Array.from(map.entries()).sort((a, b) => a[0].localeCompare(b[0]));
  }, [state.tasks]);

  const pendingTopics = state.topics.filter(
    (t) =>
      t.status !== "completed" &&
      (selectedSubjectIds.length === 0 || selectedSubjectIds.includes(t.subjectId))
  );

  function toggleSubjectFilter(id: string) {
    setSelectedSubjectIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  }

  async function handleGeneratePlan(e: React.FormEvent) {
    e.preventDefault();
    setPlanError(null);
    setPlanSummary(null);

    if (examDate < today) {
      setPlanError("Please choose an exam date on or after today.");
      return;
    }
    if (pendingTopics.length === 0) {
      setPlanError("Select at least one subject with pending (incomplete) chapters.");
      return;
    }

    const cappedMinutes = Math.max(15, Math.min(600, Number(dailyCap) || 120));
    onUpdateDailyCap(cappedMinutes);
    setGenerating(true);

    try {
      const res = await generateStudyPlan({
        startDate: today,
        examDate,
        dailyAvailableMinutes: cappedMinutes,
        pendingTopics: pendingTopics.map((t) => ({
          topicId: t.id,
          subjectId: t.subjectId,
          subjectName: subjectMap.get(t.subjectId)?.title || "General",
          title: t.title,
          estimatedMinutes: t.estimatedMinutes,
        })),
        focusNote: focusNote.trim() || undefined,
      });

      const hydrated: StudyTask[] = res.tasks.map((t) => ({
        id: uid("task"),
        subjectId: t.subjectId,
        topicId: t.topicId || undefined,
        title: t.title,
        dueDate: t.dueDate,
        durationMinutes: t.durationMinutes,
        sessionType: t.sessionType,
        priority: t.priority,
        completed: false,
        createdAt: new Date().toISOString(),
      }));

      onReplaceAiTasks(hydrated, res.strategySummary);
      setPlanSummary({
        strategySummary: res.strategySummary,
        tradeOffNote: res.tradeOffNote,
        fitsInSchedule: res.fitsInSchedule,
      });
      onNotify(
        `Built a ${hydrated.length}-session plan respecting ${cappedMinutes} min/day.`,
        "success"
      );
    } catch (err) {
      setPlanError(
        err instanceof Error ? err.message : "Could not generate study plan. Please retry."
      );
    } finally {
      setGenerating(false);
    }
  }

  function handleSaveManualTask(e: React.FormEvent) {
    e.preventDefault();
    if (!tTitle.trim()) return;
    const dur = Math.max(10, Math.min(240, Number(tMinutes) || 30));
    const existingUsed = state.tasks
      .filter((t) => t.dueDate === tDate && !t.completed)
      .reduce((sum, t) => sum + t.durationMinutes, 0);

    onAddTask({
      id: uid("task"),
      subjectId: tSubjectId || state.subjects[0]?.id || "",
      title: tTitle.trim(),
      dueDate: tDate,
      durationMinutes: dur,
      sessionType: tType,
      priority: tPriority,
      completed: false,
      createdAt: new Date().toISOString(),
    });
    setTaskModalOpen(false);
    setTTitle("");
    if (existingUsed + dur > state.profile.dailyAvailableMinutes) {
      onNotify(
        `Added task. Note: ${formatShortDate(tDate)} now exceeds your ${state.profile.dailyAvailableMinutes} min daily cap.`,
        "info"
      );
    } else {
      onNotify("Added study task.", "success");
    }
  }

  return (
    <div className="space-y-6 animate-view-in">
      {/* Header + Segmented View Switch */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
        <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-white">
          {subView === "timetable" ? "Planner" : "Progress"}
        </h1>

        <div className="inline-flex items-center gap-1 tab-track self-start">
          <button
            type="button"
            onClick={() => setSubView("timetable")}
            className={`px-4 py-2 rounded-full text-xs font-medium transition-all whitespace-nowrap shrink-0 ${
              subView === "timetable" ? "tab-active" : "text-zinc-400 hover:text-white"
            }`}
          >
            Study Timetable
          </button>
          <button
            type="button"
            onClick={() => setSubView("progress")}
            className={`px-4 py-2 rounded-full text-xs font-medium transition-all whitespace-nowrap shrink-0 ${
              subView === "progress" ? "tab-active" : "text-zinc-400 hover:text-white"
            }`}
          >
            Progress & Mastery
          </button>
        </div>
      </div>

      {subView === "progress" ? (
        <ProgressPanel state={state} onOpenPractice={onOpenPractice} />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* AI Plan Generator Card */}
          <form
            onSubmit={handleGeneratePlan}
            className="lg:col-span-5 glass-card rounded-3xl p-5 space-y-4"
          >
            <h2 className="text-base font-semibold text-white">AI Study Plan</h2>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-zinc-300">Target exam date</label>
                <input
                  type="date"
                  min={today}
                  value={examDate}
                  onChange={(e) => setExamDate(e.target.value)}
                  className="w-full rounded-xl bg-[#080A0E] border border-white/[0.11] px-3 py-2 text-sm text-zinc-100"
                />
              </div>
              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-zinc-300">
                  Daily cap (min)
                </label>
                <input
                  type="number"
                  min={15}
                  max={600}
                  step={15}
                  value={dailyCap}
                  onChange={(e) => setDailyCap(Number(e.target.value) || 60)}
                  className="w-full rounded-xl bg-[#080A0E] border border-white/[0.11] px-3 py-2 text-sm font-mono tabular-nums text-zinc-100"
                />
              </div>
            </div>

            <div className="space-y-2">
              <p className="text-xs font-medium text-zinc-300">
                Include subjects ({pendingTopics.length} pending chapters selected)
              </p>
              {state.subjects.length === 0 ? (
                <p className="text-xs text-zinc-500">Add a subject in Study first.</p>
              ) : (
                <div className="flex flex-wrap gap-2">
                  {state.subjects.map((s) => {
                    const active = selectedSubjectIds.includes(s.id);
                    return (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => toggleSubjectFilter(s.id)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
                          active
                            ? "bg-blue-500/20 border-blue-400/45 text-white"
                            : "bg-[#080A0E] border-white/[0.08] text-zinc-400 hover:text-zinc-200"
                        }`}
                      >
                        {s.title}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-zinc-300">
                Priority note (optional)
              </label>
              <input
                type="text"
                maxLength={200}
                placeholder="e.g., Focus extra revision on Physics formulas"
                value={focusNote}
                onChange={(e) => setFocusNote(e.target.value)}
                className="w-full rounded-xl bg-[#080A0E] border border-white/[0.11] px-3 py-2 text-sm text-zinc-100"
              />
            </div>

            {planError && (
              <div
                role="alert"
                className="rounded-xl bg-rose-950/60 border border-rose-500/40 p-3 text-xs text-rose-100 flex items-start gap-2"
              >
                <AlertCircle className="w-4 h-4 text-rose-300 shrink-0 mt-0.5" />
                <span>{planError}</span>
              </div>
            )}

            {planSummary && (
              <div
                className={`rounded-xl border p-3.5 text-xs space-y-1.5 leading-relaxed ${
                  planSummary.fitsInSchedule
                    ? "bg-emerald-950/35 border-emerald-500/35 text-emerald-100"
                    : "bg-amber-950/40 border-amber-500/35 text-amber-100"
                }`}
              >
                <p className="font-semibold">
                  {planSummary.fitsInSchedule
                    ? "Timetable fits within your available hours"
                    : "Schedule capped to avoid overloading your days"}
                </p>
                {planSummary.strategySummary && <p>{planSummary.strategySummary}</p>}
                {planSummary.tradeOffNote && (
                  <p className="opacity-90">{planSummary.tradeOffNote}</p>
                )}
              </div>
            )}

            <button
              type="submit"
              disabled={generating || pendingTopics.length === 0}
              className="w-full min-h-[44px] btn-royal text-sm font-semibold  disabled:opacity-40 inline-flex items-center justify-center gap-2 transition-colors"
            >
              {generating ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Wand2 className="w-4 h-4" />
              )}
              {generating ? "Building Timetable..." : "Generate Balanced Plan"}
            </button>
          </form>

          {/* Editable Timetable Column */}
          <div className="lg:col-span-7 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2 text-xs text-zinc-400 tabular-nums">
                <span>{state.tasks.filter((t) => !t.completed).length} pending tasks</span>
                <span aria-hidden="true">·</span>
                <span>{state.profile.dailyAvailableMinutes} min/day cap</span>
              </div>

              <div className="flex items-center gap-2">
                {overdueTasks.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      const res = onRescheduleAllOverdue();
                      onNotify(res.message, res.moved > 0 ? "success" : "info");
                    }}
                    className="min-h-[38px] px-3 py-1.5 rounded-xl bg-amber-500/15 border border-amber-400/35 text-amber-200 text-xs font-medium inline-flex items-center gap-1.5"
                  >
                    <CalendarClock className="w-3.5 h-3.5" />
                    Reschedule {overdueTasks.length} Missed
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setTSubjectId(state.subjects[0]?.id || "");
                    setTDate(today);
                    setTaskModalOpen(true);
                  }}
                  className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-[#141721]/90 border border-white/[0.11] text-zinc-100 hover:border-blue-400/50 text-xs font-medium inline-flex items-center gap-1.5"
                >
                  <Plus className="w-3.5 h-3.5 text-blue-300" />
                  Add Task
                </button>
              </div>
            </div>

            {groupedDates.length === 0 ? (
              <EmptyState
                icon={<CalendarClock className="w-5 h-5" />}
                title="No scheduled sessions yet"
                description="Generate a balanced timetable using your exam date and daily study hours, or add your first task manually."
                actionLabel="Add Manual Task"
                onAction={() => setTaskModalOpen(true)}
              />
            ) : (
              <div className="space-y-4">
                {groupedDates.map(([dateKey, dayTasks]) => {
                  const usedMin = dayTasks.reduce((sum, t) => sum + t.durationMinutes, 0);
                  const capPct = Math.min(
                    100,
                    Math.round((usedMin / Math.max(15, state.profile.dailyAvailableMinutes)) * 100)
                  );
                  const overCap = usedMin > state.profile.dailyAvailableMinutes;
                  const isPast = dateKey < today;
                  const dayLabel =
                    dateKey === today
                      ? `Today · ${formatShortDate(dateKey)}`
                      : dateKey === addDaysISO(today, 1)
                      ? `Tomorrow · ${formatShortDate(dateKey)}`
                      : formatShortDate(dateKey);

                  return (
                    <section
                      key={dateKey}
                      className="rounded-2xl glass-card p-5 space-y-3"
                    >
                      <div className="space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <h3
                            className={`text-sm font-semibold ${
                              isPast ? "text-amber-300" : "text-zinc-100"
                            }`}
                          >
                            {dayLabel} {isPast ? "(Past due)" : ""}
                          </h3>
                          <span
                            className={`text-xs font-mono tabular-nums ${
                              overCap ? "text-rose-300" : "text-zinc-400"
                            }`}
                          >
                            {usedMin} / {state.profile.dailyAvailableMinutes} min
                          </span>
                        </div>
                        <div className="h-1.5 rounded-full bg-[#080A0E] overflow-hidden">
                          <div
                            className={`h-full rounded-full transition-all duration-300 ${
                              overCap ? "bg-rose-400" : "bg-gradient-to-r from-[#2563EB] to-[#60A5FA]"
                            }`}
                            style={{ width: `${capPct}%` }}
                          />
                        </div>
                      </div>

                      <div className="divide-y divide-white/[0.08]">
                        {dayTasks.map((task) => {
                          const subj = subjectMap.get(task.subjectId);
                          return (
                            <div
                              key={task.id}
                              className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                            >
                              <div className="flex items-start gap-3 min-w-0">
                                <button
                                  type="button"
                                  onClick={() => onToggleTask(task.id)}
                                  className="mt-0.5 shrink-0"
                                  aria-label={`Toggle completion for ${task.title}`}
                                >
                                  {task.completed ? (
                                    <CheckCircle2 className="w-5 h-5 text-emerald-400" />
                                  ) : (
                                    <Circle className="w-5 h-5 text-zinc-500 hover:text-blue-300" />
                                  )}
                                </button>
                                <div className="min-w-0">
                                  <p
                                    className={`text-sm font-medium leading-snug ${
                                      task.completed
                                        ? "line-through text-zinc-500"
                                        : "text-zinc-100"
                                    }`}
                                  >
                                    {task.title}
                                  </p>
                                  <div className="flex flex-wrap items-center gap-x-2 text-xs text-zinc-400 mt-0.5 tabular-nums">
                                    <span>{subj?.title || "General"}</span>
                                    <span aria-hidden="true">·</span>
                                    <span className="capitalize">{task.sessionType}</span>
                                    <span aria-hidden="true">·</span>
                                    <span>{task.durationMinutes} min</span>
                                    <span aria-hidden="true">·</span>
                                    <span className="capitalize">{task.priority}</span>
                                  </div>
                                </div>
                              </div>

                              <div className="flex items-center gap-2 pl-8 sm:pl-0 shrink-0">
                                <input
                                  type="date"
                                  value={task.dueDate}
                                  onChange={(e) => {
                                    if (e.target.value) {
                                      onRescheduleTask(task.id, e.target.value);
                                    }
                                  }}
                                  aria-label={`Reschedule ${task.title}`}
                                  className="rounded-lg bg-[#080A0E] border border-white/[0.10] px-2 py-1 text-[11px] font-mono text-zinc-300"
                                />
                                <button
                                  type="button"
                                  onClick={() => onDeleteTask(task.id)}
                                  className="p-1.5 rounded-lg text-zinc-500 hover:text-rose-300"
                                  aria-label={`Delete ${task.title}`}
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </section>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Manual Task Modal */}
      <Modal
        open={taskModalOpen}
        onClose={() => setTaskModalOpen(false)}
        title="Add study task"
      >
        <form onSubmit={handleSaveManualTask} className="space-y-4">
          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-zinc-300">Task title</label>
            <input
              type="text"
              required
              maxLength={120}
              placeholder="e.g., Practice 10 quadratic equations"
              value={tTitle}
              onChange={(e) => setTTitle(e.target.value)}
              className="w-full rounded-xl bg-[#080A0E] border border-white/[0.11] px-3.5 py-2.5 text-sm text-zinc-100"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-zinc-300">Subject</label>
              <select
                value={tSubjectId}
                onChange={(e) => setTSubjectId(e.target.value)}
                className="w-full rounded-xl bg-[#080A0E] border border-white/[0.11] px-3 py-2.5 text-sm text-zinc-100"
              >
                <option value="">General</option>
                {state.subjects.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.title}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-zinc-300">Date</label>
              <input
                type="date"
                value={tDate}
                onChange={(e) => setTDate(e.target.value)}
                className="w-full rounded-xl bg-[#080A0E] border border-white/[0.11] px-3 py-2.5 text-sm text-zinc-100"
              />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-zinc-300">Minutes</label>
              <input
                type="number"
                min={10}
                max={240}
                value={tMinutes}
                onChange={(e) => setTMinutes(Number(e.target.value) || 30)}
                className="w-full rounded-xl bg-[#080A0E] border border-white/[0.11] px-3 py-2.5 text-sm font-mono tabular-nums text-zinc-100"
              />
            </div>
            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-zinc-300">Type</label>
              <select
                value={tType}
                onChange={(e) => setTType(e.target.value as SessionType)}
                className="w-full rounded-xl bg-[#080A0E] border border-white/[0.11] px-2.5 py-2.5 text-xs text-zinc-100"
              >
                <option value="study">Study</option>
                <option value="practice">Practice</option>
                <option value="revision">Revision</option>
              </select>
            </div>
            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-zinc-300">Priority</label>
              <select
                value={tPriority}
                onChange={(e) => setTPriority(e.target.value as PriorityLevel)}
                className="w-full rounded-xl bg-[#080A0E] border border-white/[0.11] px-2.5 py-2.5 text-xs text-zinc-100"
              >
                <option value="high">High</option>
                <option value="medium">Medium</option>
                <option value="low">Low</option>
              </select>
            </div>
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => setTaskModalOpen(false)}
              className="px-4 py-2.5 rounded-xl text-sm font-medium text-zinc-300 hover:bg-white/[0.09]"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2.5 btn-royal text-sm font-semibold "
            >
              Save Task
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
