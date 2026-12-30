import React, { useState } from "react";
import { AlertTriangle, CheckSquare, FileText, Square } from "lucide-react";
import type { PendingDocumentExtraction } from "../types";
import { formatBytes } from "../lib/api";
import { Modal } from "./ui/Primitives";

interface DocumentReviewModalProps {
  extraction: PendingDocumentExtraction | null;
  subjectName: string;
  onClose: () => void;
  onSave: (edited: PendingDocumentExtraction, addSelectedChapters: boolean) => void;
}

export const DocumentReviewModal: React.FC<DocumentReviewModalProps> = ({
  extraction,
  subjectName,
  onClose,
  onSave,
}) => {
  const [draft, setDraft] = useState<PendingDocumentExtraction | null>(extraction);

  React.useEffect(() => {
    setDraft(extraction);
  }, [extraction]);

  if (!draft) return null;

  const selectedCount = draft.chapters.filter((c) => c.selected).length;

  const updateChapter = (
    idx: number,
    patch: Partial<PendingDocumentExtraction["chapters"][number]>
  ) => {
    setDraft((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        chapters: prev.chapters.map((c, i) => (i === idx ? { ...c, ...patch } : c)),
      };
    });
  };

  return (
    <Modal
      open={Boolean(extraction)}
      onClose={onClose}
      title="Review extracted study material"
      subtitle={`Verify AI-extracted topics and references before saving to ${subjectName}.`}
      maxWidthClass="max-w-2xl"
    >
      <div className="space-y-5">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-zinc-400">
          <FileText className="w-3.5 h-3.5 text-blue-300" />
          <span className="text-zinc-200 font-medium">{draft.fileName}</span>
          <span aria-hidden="true">·</span>
          <span className="tabular-nums">{formatBytes(draft.sizeBytes)}</span>
          {draft.pagesDetected > 0 && (
            <>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">{draft.pagesDetected} pages detected</span>
            </>
          )}
        </div>

        {!draft.isReadable && (
          <div className="rounded-xl bg-amber-950/50 border border-amber-500/35 p-3.5 flex items-start gap-2.5 text-xs text-amber-100 leading-relaxed">
            <AlertTriangle className="w-4 h-4 text-amber-300 shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold text-amber-200">Readability warning</p>
              <p className="mt-0.5">
                {draft.readabilityNote ||
                  "Parts of this scan or handwritten note were hard to read. Review carefully before saving."}
              </p>
            </div>
          </div>
        )}

        <div className="space-y-1.5">
          <label className="block text-xs font-medium text-zinc-300">Document title</label>
          <input
            type="text"
            value={draft.documentTitle}
            onChange={(e) => setDraft({ ...draft, documentTitle: e.target.value })}
            className="w-full rounded-xl bg-[#080A0E] border border-white/[0.11] px-3.5 py-2.5 text-sm text-zinc-100 focus:border-blue-400"
          />
        </div>

        <div className="space-y-1.5">
          <label className="block text-xs font-medium text-zinc-300">
            Summary (AI-generated, editable)
          </label>
          <textarea
            rows={3}
            value={draft.summary}
            onChange={(e) => setDraft({ ...draft, summary: e.target.value })}
            className="w-full rounded-xl bg-[#080A0E] border border-white/[0.11] px-3.5 py-2.5 text-sm text-zinc-100 focus:border-blue-400 leading-relaxed"
          />
        </div>

        {/* Extracted chapters */}
        <div className="space-y-2.5">
          <div className="flex items-center justify-between">
            <p className="text-xs font-medium text-zinc-300">
              Extracted chapters & topics ({selectedCount} selected to add)
            </p>
          </div>
          {draft.chapters.length === 0 ? (
            <p className="text-xs text-zinc-400 py-2">
              No distinct chapters detected. You can still save the summary and extracted text as a study material.
            </p>
          ) : (
            <div className="space-y-3">
              {draft.chapters.map((ch, idx) => (
                <div
                  key={idx}
                  className={`rounded-xl border p-3.5 transition-colors ${
                    ch.selected
                      ? "bg-[#080A0E] border-blue-400/35"
                      : "bg-[#080A0E]/50 border-white/[0.08]"
                  }`}
                >
                  <div className="flex items-start gap-2.5">
                    <button
                      type="button"
                      onClick={() => updateChapter(idx, { selected: !ch.selected })}
                      className="mt-1 text-blue-300 shrink-0"
                      aria-label={ch.selected ? "Deselect chapter" : "Select chapter"}
                    >
                      {ch.selected ? (
                        <CheckSquare className="w-4 h-4" />
                      ) : (
                        <Square className="w-4 h-4 text-zinc-500" />
                      )}
                    </button>
                    <div className="flex-1 space-y-2 min-w-0">
                      <input
                        type="text"
                        value={ch.title}
                        onChange={(e) => updateChapter(idx, { title: e.target.value })}
                        className="w-full rounded-lg bg-[#11131A]/90 border border-white/[0.10] px-2.5 py-1.5 text-sm font-medium text-zinc-100"
                      />
                      <textarea
                        rows={2}
                        value={ch.notes}
                        onChange={(e) => updateChapter(idx, { notes: e.target.value })}
                        className="w-full rounded-lg bg-[#11131A]/90 border border-white/[0.10] px-2.5 py-1.5 text-xs text-zinc-300 leading-relaxed"
                      />
                      <div className="flex flex-wrap items-center gap-3 text-xs text-zinc-400">
                        <label className="inline-flex items-center gap-1.5">
                          <span>Est. min:</span>
                          <input
                            type="number"
                            min={5}
                            max={240}
                            value={ch.estimatedMinutes}
                            onChange={(e) =>
                              updateChapter(idx, {
                                estimatedMinutes: Math.max(5, Math.min(240, Number(e.target.value) || 30)),
                              })
                            }
                            className="w-16 rounded-md bg-[#11131A]/90 border border-white/[0.10] px-2 py-1 text-xs font-mono tabular-nums text-zinc-100"
                          />
                        </label>
                        <label className="inline-flex items-center gap-1.5">
                          <span>Page ref:</span>
                          <input
                            type="text"
                            placeholder="None visible"
                            value={ch.pageReference}
                            onChange={(e) => updateChapter(idx, { pageReference: e.target.value })}
                            className="w-28 rounded-md bg-[#11131A]/90 border border-white/[0.10] px-2 py-1 text-xs font-mono text-zinc-100 placeholder:text-zinc-600"
                          />
                        </label>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {draft.studyQuestions.length > 0 && (
          <div className="space-y-1.5">
            <p className="text-xs font-medium text-zinc-300">Suggested study questions</p>
            <ul className="space-y-1 list-disc pl-5 text-xs text-zinc-300 leading-relaxed">
              {draft.studyQuestions.map((q, idx) => (
                <li key={idx}>{q}</li>
              ))}
            </ul>
          </div>
        )}

        <details className="rounded-xl bg-[#080A0E] border border-white/[0.09] p-3">
          <summary className="cursor-pointer text-xs font-medium text-zinc-300 select-none">
            Preview extracted text ({draft.extractedText.length} characters)
          </summary>
          <pre className="mt-2.5 max-h-48 overflow-y-auto whitespace-pre-wrap font-mono text-xs text-zinc-400 leading-relaxed">
            {draft.extractedText || "No text extracted."}
          </pre>
        </details>

        <div className="flex flex-wrap items-center justify-end gap-2.5 pt-3 border-t border-white/[0.08]">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2.5 rounded-xl text-sm font-medium text-zinc-300 hover:text-white hover:bg-white/[0.09] transition-colors"
          >
            Discard
          </button>
          <button
            type="button"
            onClick={() => onSave(draft, false)}
            className="px-4 py-2.5 rounded-xl bg-white/[0.06] border border-white/[0.11] text-sm font-medium text-zinc-100 hover:border-blue-400/50 transition-colors"
          >
            Save material only
          </button>
          {draft.chapters.length > 0 && (
            <button
              type="button"
              onClick={() => onSave(draft, true)}
              disabled={selectedCount === 0}
              className="px-4 py-2.5 btn-royal text-sm font-semibold  disabled:opacity-40 transition-colors"
            >
              Save + add {selectedCount} {selectedCount === 1 ? "topic" : "topics"}
            </button>
          )}
        </div>
      </div>
    </Modal>
  );
};
