import React, { useState } from "react";
import {
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  Loader2,
  Plus,
  RotateCw,
  Trash2,
} from "lucide-react";
import type {
  ChapterTopic,
  Flashcard,
  FlashcardStatus,
  StudySource,
  Subject,
} from "../types";
import { generateFlashcards } from "../lib/api";
import { uid } from "../data/store";
import { Modal } from "./ui/Primitives";

interface FlashcardsModalProps {
  open: boolean;
  subject: Subject | null;
  topic: ChapterTopic | null;
  sources: StudySource[];
  flashcards: Flashcard[];
  onClose: () => void;
  onAddCards: (cards: Flashcard[]) => void;
  onUpdateCardStatus: (cardId: string, status: FlashcardStatus) => void;
  onDeleteCard: (cardId: string) => void;
  onNotify: (msg: string, tone?: "info" | "error" | "success") => void;
}

export const FlashcardsModal: React.FC<FlashcardsModalProps> = ({
  open,
  subject,
  topic,
  sources,
  flashcards,
  onClose,
  onAddCards,
  onUpdateCardStatus,
  onDeleteCard,
  onNotify,
}) => {
  const [index, setIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [addingManual, setAddingManual] = useState(false);
  const [frontInput, setFrontInput] = useState("");
  const [backInput, setBackInput] = useState("");
  const [reviewFilter, setReviewFilter] = useState<"all" | "review">("all");

  const topicCards = topic
    ? flashcards.filter((c) => c.topicId === topic.id)
    : [];

  const visibleCards =
    reviewFilter === "review"
      ? topicCards.filter((c) => c.status === "review" || c.status === "not_sure")
      : topicCards;

  React.useEffect(() => {
    setIndex(0);
    setFlipped(false);
  }, [topic?.id, reviewFilter, open]);

  React.useEffect(() => {
    if (index >= visibleCards.length && visibleCards.length > 0) {
      setIndex(visibleCards.length - 1);
    }
  }, [visibleCards.length, index]);

  if (!subject || !topic) return null;

  const current = visibleCards[index] || null;
  const knownCount = topicCards.filter((c) => c.status === "know").length;
  const reviewCount = topicCards.filter((c) => c.status === "review" || c.status === "not_sure").length;

  async function handleGenerateDeck() {
    if (!subject || !topic) return;
    setLoading(true);
    setError(null);
    try {
      const sourceText = sources
        .filter((s) => s.subjectId === subject.id && s.processingStatus === "processed")
        .slice(0, 2)
        .map((s) => s.extractedText)
        .join("\n\n")
        .slice(0, 5000);

      const res = await generateFlashcards({
        subjectName: subject.title,
        chapterTitle: topic.title,
        chapterNotes: topic.notes,
        sourceText: sourceText || undefined,
        count: 6,
      });

      const created: Flashcard[] = res.cards.map((c) => ({
        id: uid("fc"),
        subjectId: subject.id,
        topicId: topic.id,
        front: c.front,
        back: c.back,
        hint: c.hint || undefined,
        status: "new",
        createdAt: new Date().toISOString(),
      }));
      onAddCards(created);
      setReviewFilter("all");
      setIndex(0);
      setFlipped(false);
      onNotify(`Generated ${created.length} flashcards for "${topic.title}".`, "success");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not generate flashcards.");
    } finally {
      setLoading(false);
    }
  }

  function handleAddManual(e: React.FormEvent) {
    e.preventDefault();
    if (!subject || !topic) return;
    if (!frontInput.trim() || !backInput.trim()) return;
    onAddCards([
      {
        id: uid("fc"),
        subjectId: subject.id,
        topicId: topic.id,
        front: frontInput.trim(),
        back: backInput.trim(),
        status: "new",
        createdAt: new Date().toISOString(),
      },
    ]);
    setFrontInput("");
    setBackInput("");
    setAddingManual(false);
    setFlipped(false);
    onNotify("Added custom flashcard.", "success");
  }

  function markStatus(status: FlashcardStatus) {
    if (!current) return;
    onUpdateCardStatus(current.id, status);
    setFlipped(false);
    if (index < visibleCards.length - 1) {
      setTimeout(() => setIndex((i) => i + 1), 160);
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Flashcards"
      subtitle={`${subject.title} · ${topic.title}`}
      maxWidthClass="max-w-xl"
    >
      <div className="space-y-5">
        {/* Progress bar & controls */}
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-zinc-400 tabular-nums">
          <span>
            {topicCards.length} total · <span className="text-emerald-300">{knownCount} know</span> ·{" "}
            <span className="text-amber-300">{reviewCount} to review</span>
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setAddingManual((v) => !v)}
              className="px-2.5 py-1.5 rounded-lg bg-white/[0.06] text-zinc-200 hover:bg-white/[0.09] inline-flex items-center gap-1"
            >
              <Plus className="w-3.5 h-3.5" />
              Add Card
            </button>
            <button
              type="button"
              onClick={handleGenerateDeck}
              disabled={loading}
              className="px-3 py-1.5 rounded-lg bg-blue-500/20 text-blue-200 hover:bg-gradient-to-r from-[#2563EB] to-[#60A5FA]/25 font-medium inline-flex items-center gap-1.5 disabled:opacity-50"
            >
              {loading && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              {topicCards.length === 0 ? "Generate Deck" : "Generate More"}
            </button>
          </div>
        </div>

        {error && (
          <div role="alert" className="rounded-xl bg-rose-950/60 border border-rose-500/40 p-3 text-xs text-rose-100 flex items-start gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-300" />
            <span>{error}</span>
          </div>
        )}

        {addingManual && (
          <form
            onSubmit={handleAddManual}
            className="rounded-xl bg-[#080A0E] border border-white/[0.08] p-4 space-y-3"
          >
            <input
              type="text"
              required
              placeholder="Question or concept cue (front)"
              value={frontInput}
              onChange={(e) => setFrontInput(e.target.value)}
              className="w-full rounded-lg bg-[#11131A]/90 border border-white/[0.11] px-3 py-2 text-sm text-zinc-100"
            />
            <textarea
              rows={2}
              required
              placeholder="Concise answer (back)"
              value={backInput}
              onChange={(e) => setBackInput(e.target.value)}
              className="w-full rounded-lg bg-[#11131A]/90 border border-white/[0.11] px-3 py-2 text-sm text-zinc-100"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setAddingManual(false)}
                className="px-3 py-1.5 text-xs text-zinc-400"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-3.5 py-1.5 btn-royal text-xs font-semibold"
              >
                Save Card
              </button>
            </div>
          </form>
        )}

        {topicCards.length > 0 && (
          <div className="inline-flex items-center gap-1 tab-track">
            <button
              type="button"
              onClick={() => setReviewFilter("all")}
              className={`px-3.5 py-1.5 rounded-full text-xs font-medium transition-all ${
                reviewFilter === "all" ? "tab-active" : "text-zinc-400 hover:text-white"
              }`}
            >
              All ({topicCards.length})
            </button>
            <button
              type="button"
              onClick={() => setReviewFilter("review")}
              className={`px-3.5 py-1.5 rounded-full text-xs font-medium transition-all ${
                reviewFilter === "review" ? "rounded-full bg-blue-500/25 text-blue-100" : "text-zinc-400 hover:text-white"
              }`}
            >
              Needs Review ({reviewCount})
            </button>
          </div>
        )}

        {!current ? (
          <div className="rounded-2xl bg-[#080A0E] border border-white/[0.08] p-8 text-center space-y-2">
            <p className="text-sm font-medium text-zinc-200">
              {reviewFilter === "review" && topicCards.length > 0
                ? "No cards currently flagged for review."
                : "No flashcards for this chapter yet."}
            </p>
            <p className="text-xs text-zinc-400">
              {reviewFilter === "review" && topicCards.length > 0
                ? "Switch back to All to practice the full deck."
                : "Click Generate Deck to create study flashcards from this topic or add one manually."}
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {/* Flip card */}
            <div className="perspective-1200">
              <button
                type="button"
                onClick={() => setFlipped((f) => !f)}
                className="relative block w-full min-h-[220px] text-left focus-visible:outline-blue-400"
                aria-label="Flip flashcard"
              >
                <div className={`relative w-full min-h-[220px] preserve-3d ${flipped ? "rotate-y-180" : ""}`}>
                  {/* Front */}
                  <div className="absolute inset-0 backface-hidden rounded-2xl bg-[#080A0E] border border-blue-400/30 p-6 flex flex-col justify-between">
                    <div className="flex items-center justify-between text-xs text-zinc-400 tabular-nums">
                      <span>Question · {index + 1} / {visibleCards.length}</span>
                      <span className="capitalize">{current.status.replace("_", " ")}</span>
                    </div>
                    <p className="text-lg font-medium text-white leading-snug text-center my-4">
                      {current.front}
                    </p>
                    <div className="flex items-center justify-between text-xs text-zinc-500">
                      <span>{current.hint ? `Hint: ${current.hint}` : "Tap card to reveal answer"}</span>
                      <RotateCw className="w-3.5 h-3.5 text-blue-300 shrink-0" />
                    </div>
                  </div>

                  {/* Back */}
                  <div className="absolute inset-0 backface-hidden rotate-y-180 rounded-2xl bg-[#131C33] border border-blue-400/50 p-6 flex flex-col justify-between">
                    <div className="flex items-center justify-between text-xs text-blue-300">
                      <span>Answer</span>
                      <span className="tabular-nums">{index + 1} / {visibleCards.length}</span>
                    </div>
                    <p className="text-base text-zinc-100 leading-relaxed text-center my-4">
                      {current.back}
                    </p>
                    <div className="text-xs text-zinc-400 text-center">
                      Mark how well you recalled this below
                    </div>
                  </div>
                </div>
              </button>
            </div>

            {/* Action buttons */}
            <div className="grid grid-cols-3 gap-2.5">
              <button
                type="button"
                onClick={() => markStatus("review")}
                className="min-h-[44px] rounded-xl bg-amber-500/15 border border-amber-400/35 text-amber-200 hover:bg-amber-500/25 text-sm font-medium transition-colors"
              >
                Review
              </button>
              <button
                type="button"
                onClick={() => markStatus("not_sure")}
                className="min-h-[44px] rounded-xl bg-white/[0.06] border border-white/[0.12] text-zinc-200 hover:border-white/[0.25] text-sm font-medium transition-colors"
              >
                Not Sure
              </button>
              <button
                type="button"
                onClick={() => markStatus("know")}
                className="min-h-[44px] rounded-xl bg-emerald-500/15 border border-emerald-400/35 text-emerald-200 hover:bg-emerald-500/25 text-sm font-medium transition-colors"
              >
                Know
              </button>
            </div>

            {/* Prev / Next / Delete */}
            <div className="flex items-center justify-between pt-2 border-t border-white/[0.08]">
              <button
                type="button"
                disabled={index === 0}
                onClick={() => {
                  setFlipped(false);
                  setIndex((i) => Math.max(0, i - 1));
                }}
                className="min-h-[38px] px-3 py-1.5 rounded-lg text-xs text-zinc-300 hover:bg-white/[0.09] disabled:opacity-30 inline-flex items-center gap-1"
              >
                <ChevronLeft className="w-4 h-4" />
                Prev
              </button>
              <button
                type="button"
                onClick={() => {
                  onDeleteCard(current.id);
                  setFlipped(false);
                  onNotify("Flashcard removed.", "info");
                }}
                className="min-h-[38px] px-3 py-1.5 rounded-lg text-xs text-zinc-400 hover:text-rose-300 inline-flex items-center gap-1"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Delete card
              </button>
              <button
                type="button"
                disabled={index >= visibleCards.length - 1}
                onClick={() => {
                  setFlipped(false);
                  setIndex((i) => Math.min(visibleCards.length - 1, i + 1));
                }}
                className="min-h-[38px] px-3 py-1.5 rounded-lg text-xs text-zinc-300 hover:bg-white/[0.09] disabled:opacity-30 inline-flex items-center gap-1"
              >
                Next
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}
      </div>
    </Modal>
  );
};
