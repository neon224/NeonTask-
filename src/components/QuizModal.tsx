import React, { useState } from "react";
import { AlertCircle, CheckCircle2, Loader2, RotateCcw, XCircle } from "lucide-react";
import type { ChapterTopic, QuizAttempt, QuizQuestion, StudySource, Subject } from "../types";
import { generateQuiz } from "../lib/api";
import { uid } from "../data/store";
import { Modal } from "./ui/Primitives";

interface QuizModalProps {
  open: boolean;
  subject: Subject | null;
  topic: ChapterTopic | null;
  sources: StudySource[];
  onClose: () => void;
  onCompleteAttempt: (attempt: QuizAttempt) => void;
}

export const QuizModal: React.FC<QuizModalProps> = ({
  open,
  subject,
  topic,
  sources,
  onClose,
  onCompleteAttempt,
}) => {
  const [difficulty, setDifficulty] = useState<"Easy" | "Medium" | "Hard">("Medium");
  const [questionType, setQuestionType] = useState<"mixed" | "mcq" | "true_false">("mixed");
  const [count, setCount] = useState<number>(5);

  const [phase, setPhase] = useState<"setup" | "taking" | "results">("setup");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [quizTitle, setQuizTitle] = useState("");
  const [questions, setQuestions] = useState<QuizQuestion[]>([]);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [showWrongOnly, setShowWrongOnly] = useState(false);

  React.useEffect(() => {
    if (open) {
      setPhase("setup");
      setError(null);
      setAnswers({});
      setShowWrongOnly(false);
    }
  }, [open, topic?.id]);

  if (!subject || !topic) return null;

  const subjectSources = sources.filter(
    (s) => s.subjectId === subject.id && s.processingStatus === "processed" && s.extractedText
  );

  async function handleGenerate() {
    if (!subject || !topic) return;
    setLoading(true);
    setError(null);
    try {
      const sourceText = subjectSources
        .slice(0, 2)
        .map((s) => s.extractedText)
        .join("\n\n")
        .slice(0, 5500);

      const res = await generateQuiz({
        subjectName: subject.title,
        chapterTitle: topic.title,
        chapterNotes: topic.notes,
        sourceText: sourceText || undefined,
        difficulty,
        questionCount: count,
        questionType,
      });

      const hydrated: QuizQuestion[] = res.questions.map((q) => ({
        ...q,
        id: uid("q"),
      }));

      setQuizTitle(res.title);
      setQuestions(hydrated);
      setAnswers({});
      setShowWrongOnly(false);
      setPhase("taking");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not generate quiz questions. Please retry."
      );
    } finally {
      setLoading(false);
    }
  }

  function handleSubmit() {
    if (!subject || !topic) return;
    const score = questions.reduce(
      (acc, q) => acc + (answers[q.id] === q.correctAnswer ? 1 : 0),
      0
    );
    const attempt: QuizAttempt = {
      id: uid("qa"),
      subjectId: subject.id,
      topicId: topic.id,
      title: quizTitle || `${topic.title} Quiz`,
      questions,
      userAnswers: { ...answers },
      score,
      total: questions.length,
      completedAt: new Date().toISOString(),
    };
    onCompleteAttempt(attempt);
    setPhase("results");
  }

  const answeredCount = questions.filter((q) => Boolean(answers[q.id])).length;
  const score = questions.reduce(
    (acc, q) => acc + (answers[q.id] === q.correctAnswer ? 1 : 0),
    0
  );
  const pct = questions.length > 0 ? Math.round((score / questions.length) * 100) : 0;

  const displayedResults = showWrongOnly
    ? questions.filter((q) => answers[q.id] !== q.correctAnswer)
    : questions;

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={phase === "setup" ? "Generate Practice Quiz" : quizTitle || "Practice Quiz"}
      subtitle={`${subject.title} · ${topic.title}`}
      maxWidthClass="max-w-2xl"
    >
      {phase === "setup" && (
        <div className="space-y-5">
          <p className="text-sm text-zinc-300 leading-relaxed">
            Questions are generated from this chapter{subjectSources.length > 0 ? " and your uploaded study materials" : ""} and server-validated so every answer key matches its options.
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-zinc-300">Difficulty</label>
              <div className="grid grid-cols-3 gap-1 tab-track">
                {(["Easy", "Medium", "Hard"] as const).map((d) => (
                  <button
                    key={d}
                    type="button"
                    onClick={() => setDifficulty(d)}
                    className={`py-2 rounded-full text-xs font-medium transition-all ${
                      difficulty === d ? "tab-active" : "text-zinc-400 hover:text-white"
                    }`}
                  >
                    {d}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-zinc-300">Format</label>
              <select
                value={questionType}
                onChange={(e) => setQuestionType(e.target.value as "mixed" | "mcq" | "true_false")}
                className="w-full rounded-xl bg-[#080A0E] border border-white/[0.11] px-3 py-2.5 text-xs text-zinc-100"
              >
                <option value="mixed">Mixed (MCQ + T/F)</option>
                <option value="mcq">Multiple Choice only</option>
                <option value="true_false">True / False only</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-zinc-300">Questions</label>
              <select
                value={count}
                onChange={(e) => setCount(Number(e.target.value))}
                className="w-full rounded-xl bg-[#080A0E] border border-white/[0.11] px-3 py-2.5 text-xs font-mono text-zinc-100"
              >
                {[3, 4, 5, 6, 8].map((n) => (
                  <option key={n} value={n}>
                    {n} questions
                  </option>
                ))}
              </select>
            </div>
          </div>

          {error && (
            <div
              role="alert"
              className="rounded-xl bg-rose-950/60 border border-rose-500/40 p-3.5 flex items-start gap-2 text-xs text-rose-100"
            >
              <AlertCircle className="w-4 h-4 text-rose-300 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <div className="flex items-center justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 rounded-xl text-sm font-medium text-zinc-300 hover:bg-white/[0.09]"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleGenerate}
              disabled={loading}
              className="px-5 py-2.5 btn-royal text-sm font-semibold  disabled:opacity-50 inline-flex items-center gap-2"
            >
              {loading && <Loader2 className="w-4 h-4 animate-spin" />}
              {loading ? "Generating & Validating..." : "Start Quiz"}
            </button>
          </div>
        </div>
      )}

      {phase === "taking" && (
        <div className="space-y-5">
          <div className="flex items-center justify-between text-xs text-zinc-400 tabular-nums">
            <span>
              Answered {answeredCount} of {questions.length}
            </span>
            <span>Answer keys verified</span>
          </div>

          <div className="space-y-4">
            {questions.map((q, idx) => (
              <div
                key={q.id}
                className="rounded-2xl bg-[#080A0E] border border-white/[0.08] p-4 space-y-3"
              >
                <div className="flex items-center justify-between gap-2 text-xs text-zinc-400">
                  <span className="font-mono">Question {idx + 1}</span>
                  <span>
                    {q.type === "true_false" ? "True / False" : "Multiple Choice"} · {q.difficulty}
                  </span>
                </div>
                <p className="text-sm font-medium text-zinc-100 leading-relaxed">{q.prompt}</p>
                <div className="space-y-2">
                  {q.options.map((opt) => {
                    const selected = answers[q.id] === opt;
                    return (
                      <button
                        key={opt}
                        type="button"
                        onClick={() => setAnswers((prev) => ({ ...prev, [q.id]: opt }))}
                        className={`w-full text-left px-3.5 py-2.5 rounded-xl border text-sm transition-colors ${
                          selected
                            ? "bg-blue-500/20 border-blue-400/60 text-white"
                            : "bg-[#11131A]/90 border-white/[0.08] text-zinc-200 hover:border-white/[0.22]"
                        }`}
                      >
                        {opt}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>

          <div className="flex items-center justify-between gap-3 pt-3 border-t border-white/[0.08]">
            <button
              type="button"
              onClick={() => setPhase("setup")}
              className="px-3 py-2 text-xs font-medium text-zinc-400 hover:text-zinc-100"
            >
              Change settings
            </button>
            <button
              type="button"
              disabled={answeredCount < questions.length}
              onClick={handleSubmit}
              className="px-5 py-2.5 btn-royal text-sm font-semibold  disabled:opacity-40"
            >
              Submit Answers
            </button>
          </div>
        </div>
      )}

      {phase === "results" && (
        <div className="space-y-5">
          <div className="rounded-2xl bg-[#080A0E] border border-white/[0.08] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <p className="text-xs text-zinc-400">Quiz result saved to Progress</p>
              <p className="text-3xl font-mono font-semibold tabular-nums text-white mt-0.5">
                {score} / {questions.length}{" "}
                <span className="text-lg text-blue-300">({pct}%)</span>
              </p>
              <p className="text-xs text-zinc-400 mt-1">
                One quiz is a single practice sample, not a final measure of mastery.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setAnswers({});
                  setShowWrongOnly(false);
                  setPhase("taking");
                }}
                className="min-h-[40px] px-3.5 py-2 rounded-xl bg-white/[0.06] text-zinc-100 text-xs font-medium inline-flex items-center gap-1.5"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Retake
              </button>
              <button
                type="button"
                onClick={() => setPhase("setup")}
                className="min-h-[40px] px-3.5 py-2 rounded-xl btn-royal text-xs font-semibold"
              >
                New Quiz
              </button>
            </div>
          </div>

          {score < questions.length && (
            <div className="flex items-center gap-1 tab-track w-fit">
              <button
                type="button"
                onClick={() => setShowWrongOnly(false)}
                className={`px-3.5 py-1.5 rounded-full text-xs font-medium transition-all ${
                  !showWrongOnly ? "tab-active" : "text-zinc-400 hover:text-white"
                }`}
              >
                All Questions ({questions.length})
              </button>
              <button
                type="button"
                onClick={() => setShowWrongOnly(true)}
                className={`px-3.5 py-1.5 rounded-full text-xs font-medium transition-all ${
                  showWrongOnly ? "rounded-full bg-blue-500/25 text-blue-100" : "text-zinc-400 hover:text-white"
                }`}
              >
                Review Wrong ({questions.length - score})
              </button>
            </div>
          )}

          <div className="space-y-3">
            {displayedResults.map((q) => {
              const userAns = answers[q.id];
              const isCorrect = userAns === q.correctAnswer;
              return (
                <div
                  key={q.id}
                  className={`rounded-2xl border p-4 space-y-2 ${
                    isCorrect
                      ? "bg-emerald-950/20 border-emerald-500/30"
                      : "bg-rose-950/20 border-rose-500/30"
                  }`}
                >
                  <div className="flex items-start gap-2.5">
                    {isCorrect ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                    ) : (
                      <XCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                    )}
                    <p className="text-sm font-medium text-zinc-100 leading-snug">{q.prompt}</p>
                  </div>
                  <div className="pl-6 space-y-1 text-xs">
                    <p className={isCorrect ? "text-emerald-300" : "text-rose-300"}>
                      Your answer: {userAns}
                    </p>
                    {!isCorrect && (
                      <p className="text-emerald-300">Correct answer: {q.correctAnswer}</p>
                    )}
                    <p className="text-zinc-300 leading-relaxed pt-1">{q.explanation}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </Modal>
  );
};
