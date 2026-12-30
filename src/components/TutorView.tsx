import React, { useEffect, useRef, useState } from "react";
import {
  AlertCircle,
  BookOpen,
  ImagePlus,
  Loader2,
  RotateCcw,
  Send,
  Trash2,
  X,
} from "lucide-react";
import {
  LANGUAGES,
  type AppState,
  type TutorDifficulty,
  type TutorMessage,
} from "../types";
import { askAiTutor, fileToBase64 } from "../lib/api";
import { uid } from "../data/store";
import { MarkdownText } from "./MarkdownText";

interface TutorViewProps {
  state: AppState;
  initialSubjectId?: string | null;
  initialTopicId?: string | null;
  onAddMessage: (msg: TutorMessage) => void;
  onClearHistory: () => void;
  onOpenPractice: (subjectId: string, topicId: string, mode: "quiz" | "flashcards") => void;
  onNotify: (msg: string, tone?: "info" | "error" | "success") => void;
}

const GROUNDING_LABELS: Record<
  NonNullable<TutorMessage["groundingStatus"]>,
  { label: string; className: string }
> = {
  from_source: { label: "Grounded in uploaded material", className: "text-emerald-300" },
  mixed: { label: "Uploaded material + general knowledge", className: "text-blue-300" },
  general_knowledge: { label: "General subject knowledge", className: "text-zinc-400" },
  needs_clarification: { label: "Needs clearer question or image", className: "text-amber-300" },
};

const MAX_IMG_BYTES = 8 * 1024 * 1024;
const ALLOWED_IMG = ["image/png", "image/jpeg", "image/webp"];

export const TutorView: React.FC<TutorViewProps> = ({
  state,
  initialSubjectId,
  initialTopicId,
  onAddMessage,
  onClearHistory,
  onOpenPractice,
  onNotify,
}) => {
  const [subjectId, setSubjectId] = useState<string>(
    initialSubjectId || state.subjects[0]?.id || ""
  );
  const [topicId, setTopicId] = useState<string>(initialTopicId || "");
  const [difficulty, setDifficulty] = useState<TutorDifficulty>("Intermediate");
  const [language, setLanguage] = useState<string>(state.profile.preferredLanguage || "English");
  const [useGrounding, setUseGrounding] = useState<boolean>(true);
  const [draft, setDraft] = useState<string>("");
  const [attachedImg, setAttachedImg] = useState<{
    name: string;
    mimeType: string;
    base64Data: string;
    previewUrl: string;
  } | null>(null);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [lastFailedPrompt, setLastFailedPrompt] = useState<string | null>(null);

  const imgInputRef = useRef<HTMLInputElement | null>(null);
  const scrollEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (initialSubjectId) setSubjectId(initialSubjectId);
  }, [initialSubjectId]);

  useEffect(() => {
    if (initialTopicId) setTopicId(initialTopicId);
  }, [initialTopicId]);

  useEffect(() => {
    if (!subjectId && state.subjects[0]) setSubjectId(state.subjects[0].id);
  }, [subjectId, state.subjects]);

  useEffect(() => {
    scrollEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [state.tutorMessages.length, loading]);

  const activeSubject = state.subjects.find((s) => s.id === subjectId);
  const subjectTopics = state.topics
    .filter((t) => t.subjectId === subjectId)
    .sort((a, b) => a.order - b.order);
  const activeTopic = subjectTopics.find((t) => t.id === topicId);
  const matchingSources = state.sources.filter(
    (s) => s.subjectId === subjectId && s.processingStatus === "processed" && s.extractedText
  );

  async function handleImagePicked(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (!ALLOWED_IMG.includes(file.type.toLowerCase())) {
      setErrorMsg("Please attach a PNG, JPEG, or WebP image.");
      return;
    }
    if (file.size > MAX_IMG_BYTES) {
      setErrorMsg("Question image must be 8 MB or smaller.");
      return;
    }
    try {
      const base64Data = await fileToBase64(file);
      const previewUrl = `data:${file.type};base64,${base64Data}`;
      setAttachedImg({
        name: file.name,
        mimeType: file.type.toLowerCase(),
        base64Data,
        previewUrl,
      });
      setErrorMsg(null);
    } catch {
      setErrorMsg("Could not read the selected image.");
    }
  }

  async function sendQuestion(questionText?: string) {
    const text = (questionText ?? draft).trim();
    if (!text && !attachedImg) return;
    if (loading) return;

    setErrorMsg(null);
    setLastFailedPrompt(null);

    const imgSnapshot = attachedImg;
    const userMessage: TutorMessage = {
      id: uid("msg"),
      role: "user",
      text: text || "Explain and solve the problem shown in the attached image.",
      subjectId: activeSubject?.id,
      topicId: activeTopic?.id,
      imagePreviewUrl: imgSnapshot?.previewUrl,
      createdAt: new Date().toISOString(),
    };

    onAddMessage(userMessage);
    if (!questionText) setDraft("");
    setAttachedImg(null);
    setLoading(true);

    try {
      const historyPayload = state.tutorMessages
        .slice(-8)
        .map((m) => ({ role: m.role, text: m.text }));

      const reply = await askAiTutor({
        message: userMessage.text,
        history: historyPayload,
        subjectName: activeSubject?.title || "General Studies",
        chapterTitle: activeTopic?.title,
        difficulty,
        language,
        useSourceGrounding: useGrounding && matchingSources.length > 0,
        sources: matchingSources.slice(0, 4).map((s) => ({
          fileName: s.fileName,
          extractedText: s.extractedText,
          pagesDetected: s.pagesDetected,
        })),
        imageAttachment: imgSnapshot
          ? { mimeType: imgSnapshot.mimeType, base64Data: imgSnapshot.base64Data }
          : undefined,
      });

      const assistantMsg: TutorMessage = {
        id: uid("msg"),
        role: "assistant",
        text: reply.answer,
        subjectId: activeSubject?.id,
        topicId: activeTopic?.id,
        groundingStatus: reply.groundingStatus,
        referencedSources: reply.referencedSources,
        followUps: reply.followUps,
        createdAt: new Date().toISOString(),
      };
      onAddMessage(assistantMsg);
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Could not reach the AI Tutor. Please retry.";
      setErrorMsg(message);
      setLastFailedPrompt(userMessage.text);
    } finally {
      setLoading(false);
    }
  }

  const starterPrompts = activeTopic
    ? [
        `Explain "${activeTopic.title}" step by step`,
        `Give me one worked example from "${activeTopic.title}"`,
        `What common mistakes should I avoid in "${activeTopic.title}"?`,
      ]
    : [
        "Solve 2x² − 7x + 3 = 0",
        "Osmosis vs active transport",
        "English conditional grammar",
      ];

  return (
    <div className="flex flex-col h-[calc(100dvh-140px)] lg:h-[calc(100dvh-3rem)] min-h-0 gap-3 animate-view-in">
      <input
        ref={imgInputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        className="hidden"
        onChange={handleImagePicked}
      />

      {/* Compact Controls Bar */}
      <div className="glass-card rounded-2xl p-3.5 space-y-2.5 shrink-0">
        <div className="flex items-center justify-between gap-2">
          <h1 className="text-lg font-semibold text-white">AI Tutor</h1>
          <div className="flex items-center gap-1.5">
            {activeSubject && activeTopic && (
              <>
                <button
                  type="button"
                  onClick={() => onOpenPractice(activeSubject.id, activeTopic.id, "quiz")}
                  className="min-h-[36px] px-3 py-1.5 rounded-lg bg-white/[0.06] hover:bg-white/[0.09] text-xs font-medium text-zinc-200 whitespace-nowrap shrink-0"
                >
                  Quiz Topic
                </button>
                <button
                  type="button"
                  onClick={() => onOpenPractice(activeSubject.id, activeTopic.id, "flashcards")}
                  className="min-h-[36px] px-3 py-1.5 rounded-lg bg-white/[0.06] hover:bg-white/[0.09] text-xs font-medium text-zinc-200 whitespace-nowrap shrink-0"
                >
                  Cards
                </button>
              </>
            )}
            {state.tutorMessages.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  onClearHistory();
                  onNotify("Cleared tutor conversation.", "info");
                }}
                className="min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-medium text-zinc-400 hover:text-rose-300 hover:bg-white/[0.08] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Clear
              </button>
            )}
          </div>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2">
          <select
            value={subjectId}
            onChange={(e) => {
              setSubjectId(e.target.value);
              setTopicId("");
            }}
            aria-label="Select subject"
            className="h-9 w-full rounded-xl bg-[#080A0E] border border-white/[0.11] px-3 text-xs text-zinc-100 focus:outline-none focus:border-blue-400/50"
          >
            <option value="">General Studies</option>
            {state.subjects.map((s) => (
              <option key={s.id} value={s.id}>
                {s.title}
              </option>
            ))}
          </select>

          <select
            value={topicId}
            onChange={(e) => setTopicId(e.target.value)}
            aria-label="Select chapter or topic"
            className="h-9 w-full rounded-xl bg-[#080A0E] border border-white/[0.11] px-3 text-xs text-zinc-100 focus:outline-none focus:border-blue-400/50"
          >
            <option value="">All chapters</option>
            {subjectTopics.map((t) => (
              <option key={t.id} value={t.id}>
                {t.title}
              </option>
            ))}
          </select>

          <select
            value={difficulty}
            onChange={(e) => setDifficulty(e.target.value as TutorDifficulty)}
            aria-label="Select difficulty"
            className="h-9 w-full rounded-xl bg-[#080A0E] border border-white/[0.11] px-3 text-xs text-zinc-100 focus:outline-none focus:border-blue-400/50"
          >
            <option value="Beginner">Beginner</option>
            <option value="Intermediate">Intermediate</option>
            <option value="Exam Prep">Exam Prep</option>
          </select>

          <select
            value={language}
            onChange={(e) => setLanguage(e.target.value)}
            aria-label="Select response language"
            className="h-9 w-full rounded-xl bg-[#080A0E] border border-white/[0.11] px-3 text-xs text-zinc-100 focus:outline-none focus:border-blue-400/50"
          >
            {LANGUAGES.map((lang) => (
              <option key={lang} value={lang}>
                {lang}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <label className="inline-flex items-center gap-2 text-zinc-300 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={useGrounding}
              onChange={(e) => setUseGrounding(e.target.checked)}
              className="rounded accent-blue-500"
            />
            <span>Use uploaded notes ({matchingSources.length})</span>
          </label>
          {!state.profile.tutorHistoryConsent && (
            <span className="text-amber-300/90">Session-only</span>
          )}
        </div>
      </div>

      {/* Chat Thread */}
      <div className="flex-1 min-h-0 flex flex-col overflow-y-auto rounded-2xl glass-card p-3.5 sm:p-5">
        {state.tutorMessages.length === 0 ? (
          <div className="my-auto flex flex-col items-center justify-center text-center max-w-md w-full mx-auto py-3 space-y-3">
            <div className="w-11 h-11 rounded-2xl bg-blue-500/15 border border-blue-400/20 text-blue-300 flex items-center justify-center shrink-0">
              <BookOpen className="w-5 h-5" />
            </div>
            <div className="space-y-1">
              <h2 className="text-base sm:text-lg font-semibold text-white">
                {activeSubject?.title || "Ask anything"}
              </h2>
              <p className="text-xs text-zinc-400">
                Type a question or attach a photo.
              </p>
            </div>
            <div className="flex flex-col w-full gap-2 pt-1">
              {starterPrompts.map((prompt) => (
                <button
                  key={prompt}
                  type="button"
                  onClick={() => sendQuestion(prompt)}
                  className="text-left px-3.5 py-2.5 rounded-xl bg-white/[0.045] border border-white/[0.08] hover:border-blue-400/40 text-sm text-zinc-200 transition-colors"
                >
                  {prompt}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className="space-y-5">
            {state.tutorMessages.map((msg) => {
              const isUser = msg.role === "user";
              const groundingMeta = msg.groundingStatus
                ? GROUNDING_LABELS[msg.groundingStatus]
                : null;
              return (
                <div
                  key={msg.id}
                  className={`animate-msg-in flex flex-col ${isUser ? "items-end" : "items-start"} gap-1.5`}
                >
                  <div
                    className={`max-w-[92%] sm:max-w-[82%] rounded-2xl px-4 py-3 ${
                      isUser
                        ? "bg-blue-500/20 border border-blue-400/35 text-white"
                        : "bg-[#151822]/90 border border-white/[0.08] text-zinc-100"
                    }`}
                  >
                    {msg.imagePreviewUrl && (
                      <img
                        src={msg.imagePreviewUrl}
                        alt="Attached question"
                        className="mb-2.5 max-h-52 rounded-xl border border-white/[0.09] object-contain"
                      />
                    )}
                    {isUser ? (
                      <p className="text-sm leading-relaxed whitespace-pre-wrap">{msg.text}</p>
                    ) : (
                      <MarkdownText content={msg.text} />
                    )}
                  </div>

                  {!isUser && groundingMeta && (
                    <div className="flex flex-wrap items-center gap-x-2 text-[11px] text-zinc-500 px-1">
                      <span className={groundingMeta.className}>{groundingMeta.label}</span>
                      {msg.referencedSources && msg.referencedSources.length > 0 && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>Sources: {msg.referencedSources.join(", ")}</span>
                        </>
                      )}
                    </div>
                  )}

                  {!isUser && msg.followUps && msg.followUps.length > 0 && (
                    <div className="flex flex-wrap gap-2 pt-1 max-w-[90%]">
                      {msg.followUps.map((fup) => (
                        <button
                          key={fup}
                          type="button"
                          disabled={loading}
                          onClick={() => sendQuestion(fup)}
                          className="text-left px-3 py-1.5 rounded-lg bg-[#11131A]/90 border border-white/[0.08] hover:border-blue-400/40 text-xs text-blue-200 transition-colors disabled:opacity-50"
                        >
                          {fup}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}

            {loading && (
              <div className="flex items-center gap-2.5 text-sm text-blue-200 px-1 py-2">
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Thinking through a step-by-step explanation...</span>
              </div>
            )}

            {errorMsg && (
              <div
                role="alert"
                className="rounded-xl bg-rose-950/60 border border-rose-500/40 px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-sm text-rose-100"
              >
                <div className="flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 text-rose-300 shrink-0 mt-0.5" />
                  <span>{errorMsg}</span>
                </div>
                {lastFailedPrompt && (
                  <button
                    type="button"
                    onClick={() => sendQuestion(lastFailedPrompt)}
                    className="px-3 py-1.5 rounded-lg bg-rose-500/20 hover:bg-rose-500/30 text-xs font-medium text-rose-100 inline-flex items-center gap-1.5 shrink-0"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    Retry
                  </button>
                )}
              </div>
            )}
            <div ref={scrollEndRef} />
          </div>
        )}
      </div>

      {/* Composer */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          sendQuestion();
        }}
        className="rounded-2xl glass-card p-2.5 sm:p-3 space-y-2 shrink-0"
      >
        {attachedImg && (
          <div className="flex items-center gap-3 px-2 py-1.5 rounded-xl bg-[#080A0E] border border-white/[0.08]">
            <img
              src={attachedImg.previewUrl}
              alt="Preview"
              className="w-10 h-10 rounded-lg object-cover shrink-0"
            />
            <span className="text-xs text-zinc-300 truncate flex-1">{attachedImg.name}</span>
            <button
              type="button"
              onClick={() => setAttachedImg(null)}
              className="p-1.5 text-zinc-400 hover:text-rose-300"
              aria-label="Remove attached image"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => imgInputRef.current?.click()}
            disabled={loading}
            className="h-11 w-11 flex items-center justify-center rounded-xl bg-white/[0.06] hover:bg-white/[0.09] text-zinc-300 hover:text-blue-300 transition-colors shrink-0 disabled:opacity-50"
            aria-label="Attach question image"
            title="Attach question image"
          >
            <ImagePlus className="w-5 h-5" />
          </button>
          <textarea
            rows={1}
            value={draft}
            onChange={(e) => {
              setDraft(e.target.value);
              const el = e.currentTarget;
              el.style.height = "44px";
              const next = Math.min(el.scrollHeight, 112);
              el.style.height = `${Math.max(44, next)}px`;
              el.style.overflowY = el.scrollHeight > 112 ? "auto" : "hidden";
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                sendQuestion();
                e.currentTarget.style.height = "44px";
                e.currentTarget.style.overflowY = "hidden";
              }
            }}
            placeholder="Ask a question..."
            className="flex-1 min-w-0 resize-none rounded-xl bg-[#080A0E] border border-white/[0.11] px-3.5 py-2.5 h-11 max-h-28 text-sm leading-6 text-zinc-100 placeholder:text-zinc-500 overflow-y-hidden focus:outline-none focus:border-blue-400/50"
          />
          <button
            type="submit"
            disabled={loading || (!draft.trim() && !attachedImg)}
            className="h-11 w-11 sm:w-auto sm:px-4 btn-royal disabled:opacity-40 transition-colors inline-flex items-center justify-center gap-2 text-sm font-semibold shrink-0"
            aria-label="Send message"
          >
            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
            <span className="hidden sm:inline">Send</span>
          </button>
        </div>
      </form>
    </div>
  );
};
