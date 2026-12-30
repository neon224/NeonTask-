import React from "react";
import type { AppState } from "../types";
import { estimateTopicMastery, formatRelativeTime } from "../data/store";

interface ProgressPanelProps {
  state: AppState;
  onOpenPractice: (subjectId: string, topicId: string, mode: "quiz" | "flashcards") => void;
}

export const ProgressPanel: React.FC<ProgressPanelProps> = ({ state, onOpenPractice }) => {
  const totalTopics = state.topics.length;
  const completedTopics = state.topics.filter((t) => t.status === "completed").length;

  const totalQuizQ = state.quizAttempts.reduce((s, a) => s + a.total, 0);
  const totalQuizCorrect = state.quizAttempts.reduce((s, a) => s + a.score, 0);
  const avgAccuracy = totalQuizQ > 0 ? Math.round((totalQuizCorrect / totalQuizQ) * 100) : null;

  const totalSessionMinutes = Math.round(
    state.sessions.reduce((s, x) => s + x.durationSeconds, 0) / 60
  );

  const cardsKnown = state.flashcards.filter((c) => c.status === "know").length;
  const subjectMap = new Map(state.subjects.map((s) => [s.id, s]));

  const masteryRows = state.topics.map((topic) => {
    const fcStatuses = state.flashcards
      .filter((c) => c.topicId === topic.id)
      .map((c) => c.status);
    const est = estimateTopicMastery(topic, state.quizAttempts, fcStatuses);
    return { topic, subject: subjectMap.get(topic.subjectId), est };
  });

  return (
    <div className="space-y-5">
      {/* Compact KPI grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="glass-card rounded-2xl p-4 sm:p-5">
          <p className="text-2xl font-mono font-semibold tabular-nums text-white">
            {completedTopics}/{totalTopics}
          </p>
          <p className="text-xs text-zinc-400 mt-1">Chapters</p>
        </div>

        <div className="glass-card rounded-2xl p-4 sm:p-5">
          <p className="text-2xl font-mono font-semibold tabular-nums text-blue-300">
            {avgAccuracy !== null ? `${avgAccuracy}%` : "—"}
          </p>
          <p className="text-xs text-zinc-400 mt-1">Quiz score</p>
        </div>

        <div className="glass-card rounded-2xl p-4 sm:p-5">
          <p className="text-2xl font-mono font-semibold tabular-nums text-white">
            {totalSessionMinutes}m
          </p>
          <p className="text-xs text-zinc-400 mt-1">Studied</p>
        </div>

        <div className="glass-card rounded-2xl p-4 sm:p-5">
          <p className="text-2xl font-mono font-semibold tabular-nums text-white">
            {cardsKnown}/{state.flashcards.length}
          </p>
          <p className="text-xs text-zinc-400 mt-1">Cards known</p>
        </div>
      </div>

      {/* Topic confidence estimates */}
      <section className="glass-card rounded-3xl p-5 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-base font-semibold text-white">Estimated mastery</h2>
          <span className="text-[11px] text-zinc-500">Estimate only</span>
        </div>

        {masteryRows.length === 0 ? (
          <p className="text-sm text-zinc-400 py-3">No chapters yet.</p>
        ) : (
          <div className="divide-y divide-white/[0.08]">
            {masteryRows.map(({ topic, subject, est }) => (
              <button
                key={topic.id}
                type="button"
                onClick={() =>
                  subject && onOpenPractice(subject.id, topic.id, "quiz")
                }
                className="w-full py-3 space-y-2 text-left hover:bg-white/[0.02] -mx-2 px-2 rounded-xl transition-colors"
              >
                <div className="flex items-center justify-between gap-3">
                  <p className="text-sm font-medium text-white truncate">{topic.title}</p>
                  <span className="text-xs font-mono tabular-nums text-blue-300 shrink-0">
                    {est.percent}%
                  </span>
                </div>
                <div className="h-1.5 rounded-full bg-white/[0.08] overflow-hidden">
                  <div
                    className="h-full rounded-full transition-all duration-500 bg-gradient-to-r from-[#2563EB] to-[#7FA9FF]"
                    style={{ width: `${est.percent}%` }}
                  />
                </div>
              </button>
            ))}
          </div>
        )}
      </section>

      {/* Recent quizzes */}
      {state.quizAttempts.length > 0 && (
        <section className="glass-card rounded-3xl p-5 space-y-2">
          <h2 className="text-base font-semibold text-white mb-1">Quiz history</h2>
          <div className="divide-y divide-white/[0.08]">
            {state.quizAttempts.slice(0, 5).map((qa) => (
              <div key={qa.id} className="py-3 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-sm font-medium text-white truncate">{qa.title}</p>
                  <p className="text-xs text-zinc-500">{formatRelativeTime(qa.completedAt)}</p>
                </div>
                <span className="text-sm font-mono font-semibold tabular-nums text-blue-300 shrink-0">
                  {qa.score}/{qa.total}
                </span>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
};
