import React, { useRef, useState } from "react";
import {
  AlertCircle,
  ArrowDown,
  ArrowUp,
  BookOpen,
  Calendar,
  CheckCircle2,
  Circle,
  Clock,
  FileText,
  FileUp,
  Layers,
  Loader2,
  MessageSquare,
  Pencil,
  Plus,
  Trash2,
} from "lucide-react";
import {
  SUBJECT_COLORS,
  type AppState,
  type ChapterTopic,
  type PendingDocumentExtraction,
  type StudySource,
  type Subject,
  type TopicStatus,
} from "../types";
import { formatShortDate, getSubjectProgress } from "../data/store";
import { fileToBase64, formatBytes, processStudyDocument } from "../lib/api";
import { ConfirmDialog, EmptyState, Modal, ProgressRing } from "./ui/Primitives";
import { DocumentReviewModal } from "./DocumentReviewModal";

interface StudyViewProps {
  state: AppState;
  selectedSubjectId: string | null;
  onSelectSubject: (id: string) => void;
  onCreateSubject: (input: Omit<Subject, "id" | "createdAt">) => void;
  onUpdateSubject: (id: string, patch: Partial<Omit<Subject, "id" | "createdAt">>) => void;
  onDeleteSubject: (id: string) => void;
  onAddTopic: (input: Omit<ChapterTopic, "id" | "createdAt" | "order">) => void;
  onUpdateTopic: (id: string, patch: Partial<Omit<ChapterTopic, "id" | "createdAt">>) => void;
  onDeleteTopic: (id: string) => void;
  onReorderTopic: (topicId: string, direction: "up" | "down") => void;
  onSaveExtractedDocument: (
    subjectId: string,
    extraction: PendingDocumentExtraction,
    addSelectedChapters: boolean
  ) => void;
  onDeleteSource: (sourceId: string) => void;
  onAskTutor: (subjectId: string, topicId?: string) => void;
  onOpenPractice: (subjectId: string, topicId: string, mode: "quiz" | "flashcards") => void;
  openSubjectModalSignal: number;
  openUploadSignal: number;
  onNotify: (msg: string, tone?: "info" | "error" | "success") => void;
}

const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;
const ALLOWED_EXTENSIONS = /\.(pdf|png|jpe?g|webp|txt|md)$/i;

export const StudyView: React.FC<StudyViewProps> = ({
  state,
  selectedSubjectId,
  onSelectSubject,
  onCreateSubject,
  onUpdateSubject,
  onDeleteSubject,
  onAddTopic,
  onUpdateTopic,
  onDeleteTopic,
  onReorderTopic,
  onSaveExtractedDocument,
  onDeleteSource,
  onAskTutor,
  onOpenPractice,
  openSubjectModalSignal,
  openUploadSignal,
  onNotify,
}) => {
  const [subTab, setSubTab] = useState<"chapters" | "materials">("chapters");

  // Subject form modal
  const [subjectModalOpen, setSubjectModalOpen] = useState(false);
  const [editingSubject, setEditingSubject] = useState<Subject | null>(null);
  const [subjTitle, setSubjTitle] = useState("");
  const [subjDesc, setSubjDesc] = useState("");
  const [subjExam, setSubjExam] = useState("");
  const [subjColor, setSubjColor] = useState(SUBJECT_COLORS[0]);

  // Topic form modal
  const [topicModalOpen, setTopicModalOpen] = useState(false);
  const [editingTopic, setEditingTopic] = useState<ChapterTopic | null>(null);
  const [topTitle, setTopTitle] = useState("");
  const [topNotes, setTopNotes] = useState("");
  const [topMinutes, setTopMinutes] = useState(35);
  const [topPageRef, setTopPageRef] = useState("");
  const [topStatus, setTopStatus] = useState<TopicStatus>("not_started");

  // Delete confirmations
  const [deleteTarget, setDeleteTarget] = useState<{
    kind: "subject" | "topic" | "source";
    id: string;
    label: string;
  } | null>(null);

  // Document processing state
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [processingFile, setProcessingFile] = useState<string | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [pendingExtraction, setPendingExtraction] = useState<PendingDocumentExtraction | null>(null);
  const [viewingSource, setViewingSource] = useState<StudySource | null>(null);

  const activeSubject =
    state.subjects.find((s) => s.id === selectedSubjectId) || state.subjects[0] || null;

  const activeTopics = activeSubject
    ? state.topics
        .filter((t) => t.subjectId === activeSubject.id)
        .sort((a, b) => a.order - b.order)
    : [];

  const activeSources = activeSubject
    ? state.sources.filter((s) => s.subjectId === activeSubject.id)
    : [];

  // Respond to external Quick Action signals
  React.useEffect(() => {
    if (openSubjectModalSignal > 0) {
      openNewSubject();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [openSubjectModalSignal]);

  React.useEffect(() => {
    if (openUploadSignal > 0 && activeSubject) {
      setSubTab("materials");
      setTimeout(() => fileInputRef.current?.click(), 80);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [openUploadSignal]);

  function openNewSubject() {
    setEditingSubject(null);
    setSubjTitle("");
    setSubjDesc("");
    setSubjExam("");
    setSubjColor(SUBJECT_COLORS[state.subjects.length % SUBJECT_COLORS.length]);
    setSubjectModalOpen(true);
  }

  function openEditSubject(subj: Subject) {
    setEditingSubject(subj);
    setSubjTitle(subj.title);
    setSubjDesc(subj.description);
    setSubjExam(subj.examDate || "");
    setSubjColor(subj.color);
    setSubjectModalOpen(true);
  }

  function handleSaveSubject(e: React.FormEvent) {
    e.preventDefault();
    const title = subjTitle.trim();
    if (!title) return;
    if (editingSubject) {
      onUpdateSubject(editingSubject.id, {
        title,
        description: subjDesc.trim(),
        examDate: subjExam || undefined,
        color: subjColor,
      });
      onNotify(`Updated "${title}".`, "success");
    } else {
      onCreateSubject({
        title,
        description: subjDesc.trim(),
        examDate: subjExam || undefined,
        color: subjColor,
      });
      onNotify(`Created subject "${title}".`, "success");
    }
    setSubjectModalOpen(false);
  }

  function openNewTopic() {
    if (!activeSubject) return;
    setEditingTopic(null);
    setTopTitle("");
    setTopNotes("");
    setTopMinutes(35);
    setTopPageRef("");
    setTopStatus("not_started");
    setTopicModalOpen(true);
  }

  function openEditTopic(topic: ChapterTopic) {
    setEditingTopic(topic);
    setTopTitle(topic.title);
    setTopNotes(topic.notes);
    setTopMinutes(topic.estimatedMinutes);
    setTopPageRef(topic.pageReference || "");
    setTopStatus(topic.status);
    setTopicModalOpen(true);
  }

  function handleSaveTopic(e: React.FormEvent) {
    e.preventDefault();
    if (!activeSubject) return;
    const title = topTitle.trim();
    if (!title) return;
    if (editingTopic) {
      onUpdateTopic(editingTopic.id, {
        title,
        notes: topNotes.trim(),
        estimatedMinutes: Math.max(5, Math.min(240, Number(topMinutes) || 35)),
        pageReference: topPageRef.trim() || undefined,
        status: topStatus,
      });
      onNotify(`Updated "${title}".`, "success");
    } else {
      onAddTopic({
        subjectId: activeSubject.id,
        title,
        notes: topNotes.trim(),
        estimatedMinutes: Math.max(5, Math.min(240, Number(topMinutes) || 35)),
        pageReference: topPageRef.trim() || undefined,
        status: topStatus,
      });
      onNotify(`Added "${title}".`, "success");
    }
    setTopicModalOpen(false);
  }

  function cycleStatus(topic: ChapterTopic) {
    const next: TopicStatus =
      topic.status === "not_started"
        ? "in_progress"
        : topic.status === "in_progress"
        ? "completed"
        : "not_started";
    onUpdateTopic(topic.id, { status: next });
  }

  async function handleFileSelected(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file || !activeSubject) return;

    setUploadError(null);
    if (!ALLOWED_EXTENSIONS.test(file.name)) {
      setUploadError(
        `"${file.name}" is not a supported file type. Please choose a PDF, PNG, JPEG, WebP image, TXT, or Markdown file.`
      );
      return;
    }
    if (file.size === 0) {
      setUploadError("The selected file is empty and cannot be processed.");
      return;
    }
    if (file.size > MAX_UPLOAD_BYTES) {
      setUploadError(
        `"${file.name}" is ${formatBytes(file.size)}, which exceeds the 10 MB limit.`
      );
      return;
    }

    let mimeType = file.type.toLowerCase();
    if (!mimeType) {
      if (file.name.toLowerCase().endsWith(".pdf")) mimeType = "application/pdf";
      else if (file.name.toLowerCase().endsWith(".md")) mimeType = "text/markdown";
      else if (file.name.toLowerCase().endsWith(".txt")) mimeType = "text/plain";
      else if (file.name.toLowerCase().endsWith(".png")) mimeType = "image/png";
      else if (file.name.toLowerCase().endsWith(".webp")) mimeType = "image/webp";
      else mimeType = "image/jpeg";
    }

    setProcessingFile(file.name);
    setSubTab("materials");
    try {
      let result: PendingDocumentExtraction;
      if (mimeType === "text/plain" || mimeType === "text/markdown") {
        const textContent = await file.text();
        result = await processStudyDocument({
          fileName: file.name,
          mimeType,
          sizeBytes: file.size,
          textContent,
          subjectName: activeSubject.title,
        });
      } else {
        const base64Data = await fileToBase64(file);
        result = await processStudyDocument({
          fileName: file.name,
          mimeType,
          sizeBytes: file.size,
          base64Data,
          subjectName: activeSubject.title,
        });
      }
      setPendingExtraction(result);
    } catch (err) {
      setUploadError(
        err instanceof Error
          ? err.message
          : "Document processing failed. Please verify the file and retry."
      );
    } finally {
      setProcessingFile(null);
    }
  }

  return (
    <div className="space-y-6 animate-view-in">
      {/* Hidden file input */}
      <input
        ref={fileInputRef}
        type="file"
        accept=".pdf,.png,.jpg,.jpeg,.webp,.txt,.md,application/pdf,image/png,image/jpeg,image/webp,text/plain,text/markdown"
        className="hidden"
        onChange={handleFileSelected}
      />

      {/* Compact Header */}
      <div className="flex items-center justify-between gap-3 pt-1">
        <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-white">
          Study
        </h1>
        <button
          type="button"
          onClick={openNewSubject}
          className="btn-royal h-10 px-4 text-xs sm:text-sm inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4" />
          New Subject
        </button>
      </div>

      {state.subjects.length === 0 ? (
        <EmptyState
          icon={<BookOpen className="w-5 h-5" />}
          title="No subjects created yet"
          description="Create your first subject to organize chapters, upload PDFs or handwritten notes, and start practicing with quizzes and flashcards."
          actionLabel="Create First Subject"
          onAction={openNewSubject}
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Subjects rail */}
          <aside className="lg:col-span-4 space-y-2.5">
            <p className="text-xs font-medium text-zinc-400 px-1">
              Subjects ({state.subjects.length})
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-2.5">
              {state.subjects.map((subject) => {
                const prog = getSubjectProgress(subject, state.topics);
                const isSelected = activeSubject?.id === subject.id;
                return (
                  <button
                    key={subject.id}
                    type="button"
                    onClick={() => onSelectSubject(subject.id)}
                    className={`w-full text-left rounded-2xl p-4 border transition-all duration-200 hover:-translate-y-0.5 flex items-center justify-between gap-3 ${
                      isSelected
                        ? "bg-blue-500/15 border-blue-400/50 shadow-[0_8px_24px_rgba(59,130,246,0.16)]"
                        : "glass-card glass-card-hover"
                    }`}
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-zinc-100 truncate">
                        {subject.title}
                      </p>
                      <div className="flex flex-wrap items-center gap-x-2 text-xs text-zinc-400 mt-0.5 tabular-nums">
                        <span>
                          {prog.completed}/{prog.total} done
                        </span>
                        {subject.examDate && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span>{formatShortDate(subject.examDate)}</span>
                          </>
                        )}
                      </div>
                    </div>
                    <ProgressRing
                      percent={prog.percent}
                      size={44}
                      strokeWidth={4}
                      color={subject.color}
                    />
                  </button>
                );
              })}
            </div>
          </aside>

          {/* Active Subject Detail */}
          {activeSubject && (
            <section className="lg:col-span-8 space-y-5">
              <div className="rounded-2xl glass-card p-5 sm:p-6 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                  <div className="space-y-1 min-w-0">
                    <h2 className="text-xl sm:text-2xl font-semibold text-white">
                      {activeSubject.title}
                    </h2>
                    {activeSubject.description && (
                      <p className="text-sm text-zinc-300 leading-relaxed">
                        {activeSubject.description}
                      </p>
                    )}
                    <div className="flex flex-wrap items-center gap-x-2 text-xs text-zinc-400 pt-1 tabular-nums">
                      <span>{activeTopics.length} chapters</span>
                      <span aria-hidden="true">·</span>
                      <span>{activeSources.length} materials</span>
                      {activeSubject.examDate && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="inline-flex items-center gap-1">
                            <Calendar className="w-3 h-3" />
                            Exam {formatShortDate(activeSubject.examDate)}
                          </span>
                        </>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => openEditSubject(activeSubject)}
                      className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl bg-white/[0.06] text-zinc-300 hover:text-blue-300 transition-colors"
                      aria-label="Edit subject"
                    >
                      <Pencil className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setDeleteTarget({
                          kind: "subject",
                          id: activeSubject.id,
                          label: activeSubject.title,
                        })
                      }
                      className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl bg-white/[0.06] text-zinc-300 hover:text-rose-300 transition-colors"
                      aria-label="Delete subject"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {/* Segmented sub-tabs + primary contextual actions */}
                <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-white/[0.08]">
                  <div className="inline-flex items-center gap-1 tab-track">
                    <button
                      type="button"
                      onClick={() => setSubTab("chapters")}
                      className={`px-4 py-2 rounded-full text-xs font-medium transition-all whitespace-nowrap shrink-0 ${
                        subTab === "chapters"
                          ? "tab-active"
                          : "text-zinc-400 hover:text-white"
                      }`}
                    >
                      Chapters & Topics
                    </button>
                    <button
                      type="button"
                      onClick={() => setSubTab("materials")}
                      className={`px-4 py-2 rounded-full text-xs font-medium transition-all whitespace-nowrap shrink-0 ${
                        subTab === "materials"
                          ? "tab-active"
                          : "text-zinc-400 hover:text-white"
                      }`}
                    >
                      Study Materials ({activeSources.length})
                    </button>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      disabled={Boolean(processingFile)}
                      className="min-h-[40px] px-3.5 py-2 rounded-xl bg-white/[0.06] border border-white/[0.11] text-xs font-medium text-zinc-100 hover:border-blue-400/50 inline-flex items-center gap-1.5 disabled:opacity-50 whitespace-nowrap shrink-0"
                    >
                      {processingFile ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin text-blue-300" />
                      ) : (
                        <FileUp className="w-3.5 h-3.5 text-blue-300" />
                      )}
                      {processingFile ? "Processing..." : "Upload File"}
                    </button>
                    <button
                      type="button"
                      onClick={openNewTopic}
                      className="min-h-[40px] px-3.5 py-2 rounded-xl bg-blue-500/20 hover:bg-blue-500/30 text-blue-200 border border-blue-400/25 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      Add Chapter
                    </button>
                  </div>
                </div>
              </div>

              {/* Processing / Error states */}
              {processingFile && (
                <div className="rounded-xl bg-[#141721]/90 border border-blue-400/35 px-4 py-3.5 flex items-center gap-3 text-sm text-blue-100">
                  <Loader2 className="w-4 h-4 animate-spin text-blue-300 shrink-0" />
                  <span>
                    Extracting text, topics, and references from <strong>{processingFile}</strong> with Gemini...
                  </span>
                </div>
              )}

              {uploadError && (
                <div
                  role="alert"
                  className="rounded-xl bg-rose-950/60 border border-rose-500/40 px-4 py-3.5 flex items-start justify-between gap-3 text-sm text-rose-100"
                >
                  <div className="flex items-start gap-2.5">
                    <AlertCircle className="w-4 h-4 text-rose-300 shrink-0 mt-0.5" />
                    <span>{uploadError}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setUploadError(null)}
                    className="text-xs text-rose-200 underline shrink-0"
                  >
                    Dismiss
                  </button>
                </div>
              )}

              {/* Chapters Tab */}
              {subTab === "chapters" && (
                <div className="space-y-3">
                  {activeTopics.length === 0 ? (
                    <EmptyState
                      icon={<Layers className="w-5 h-5" />}
                      title="No chapters yet"
                      description="Add chapters manually or upload a PDF, photo of handwritten notes, or text file to extract topics automatically."
                      actionLabel="Add First Chapter"
                      onAction={openNewTopic}
                    />
                  ) : (
                    activeTopics.map((topic, idx) => (
                      <article
                        key={topic.id}
                        className="rounded-2xl glass-card p-5 space-y-3.5"
                      >
                        <div className="flex items-start gap-3">
                          <button
                            type="button"
                            onClick={() => cycleStatus(topic)}
                            className="mt-0.5 min-h-[36px] min-w-[36px] flex items-center justify-center rounded-xl hover:bg-white/[0.09] transition-colors shrink-0"
                            title="Cycle completion status"
                            aria-label={`Mark status for ${topic.title}`}
                          >
                            {topic.status === "completed" ? (
                              <CheckCircle2 className="w-5 h-5 text-emerald-400" />
                            ) : topic.status === "in_progress" ? (
                              <Clock className="w-5 h-5 text-blue-300" />
                            ) : (
                              <Circle className="w-5 h-5 text-zinc-500" />
                            )}
                          </button>

                          <div className="min-w-0 flex-1 space-y-1">
                            <h3
                              className={`text-base font-semibold leading-snug ${
                                topic.status === "completed" ? "text-zinc-300" : "text-zinc-100"
                              }`}
                            >
                              {topic.title}
                            </h3>
                            <div className="flex flex-wrap items-center gap-x-2 text-xs text-zinc-400 tabular-nums">
                              <span>
                                {topic.status === "completed"
                                  ? "Completed"
                                  : topic.status === "in_progress"
                                  ? "In progress"
                                  : "Not started"}
                              </span>
                              <span aria-hidden="true">·</span>
                              <span>{topic.estimatedMinutes} min</span>
                              {topic.pageReference && (
                                <>
                                  <span aria-hidden="true">·</span>
                                  <span className="font-mono">{topic.pageReference}</span>
                                </>
                              )}
                            </div>
                            {topic.notes && (
                              <p className="text-sm text-zinc-300/90 leading-relaxed pt-1">
                                {topic.notes}
                              </p>
                            )}
                          </div>

                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={() => onReorderTopic(topic.id, "up")}
                              disabled={idx === 0}
                              className="p-2 rounded-lg text-zinc-400 hover:text-zinc-100 disabled:opacity-25"
                              aria-label="Move chapter up"
                            >
                              <ArrowUp className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => onReorderTopic(topic.id, "down")}
                              disabled={idx === activeTopics.length - 1}
                              className="p-2 rounded-lg text-zinc-400 hover:text-zinc-100 disabled:opacity-25"
                              aria-label="Move chapter down"
                            >
                              <ArrowDown className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => openEditTopic(topic)}
                              className="p-2 rounded-lg text-zinc-400 hover:text-blue-300"
                              aria-label="Edit chapter"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                setDeleteTarget({ kind: "topic", id: topic.id, label: topic.title })
                              }
                              className="p-2 rounded-lg text-zinc-400 hover:text-rose-300"
                              aria-label="Delete chapter"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-2 pl-12 pt-2 border-t border-white/[0.07]">
                          <button
                            type="button"
                            onClick={() => onAskTutor(activeSubject.id, topic.id)}
                            className="min-h-[36px] px-3 py-1.5 rounded-lg bg-white/[0.06] hover:bg-white/[0.09] text-xs font-medium text-blue-200 inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
                          >
                            <MessageSquare className="w-3.5 h-3.5" />
                            Ask Tutor
                          </button>
                          <button
                            type="button"
                            onClick={() => onOpenPractice(activeSubject.id, topic.id, "quiz")}
                            className="min-h-[36px] px-3 py-1.5 rounded-lg bg-white/[0.06] hover:bg-white/[0.09] text-xs font-medium text-zinc-200 whitespace-nowrap shrink-0"
                          >
                            Generate Quiz
                          </button>
                          <button
                            type="button"
                            onClick={() => onOpenPractice(activeSubject.id, topic.id, "flashcards")}
                            className="min-h-[36px] px-3 py-1.5 rounded-lg bg-white/[0.06] hover:bg-white/[0.09] text-xs font-medium text-zinc-200 whitespace-nowrap shrink-0"
                          >
                            Flashcards
                          </button>
                        </div>
                      </article>
                    ))
                  )}
                </div>
              )}

              {/* Study Materials Tab */}
              {subTab === "materials" && (
                <div className="space-y-3">
                  <div className="glass-card rounded-2xl p-6 text-center space-y-3">
                    <p className="text-sm font-medium text-white">
                      PDF, Image, or Notes (max 10 MB)
                    </p>
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      disabled={Boolean(processingFile)}
                      className="btn-royal h-10 px-5 text-sm inline-flex items-center gap-2 disabled:opacity-50 whitespace-nowrap shrink-0"
                    >
                      <FileUp className="w-4 h-4" />
                      Upload File
                    </button>
                  </div>

                  {activeSources.length === 0 ? (
                    <p className="text-sm text-zinc-400 py-4 text-center">
                      No study materials saved for {activeSubject.title} yet.
                    </p>
                  ) : (
                    activeSources.map((src) => (
                      <article
                        key={src.id}
                        className="rounded-2xl glass-card p-5 space-y-2.5"
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0">
                            <h3 className="text-base font-semibold text-zinc-100">
                              {src.documentTitle || src.fileName}
                            </h3>
                            <div className="flex flex-wrap items-center gap-x-2 text-xs text-zinc-400 mt-0.5 tabular-nums">
                              <span>{src.fileName}</span>
                              <span aria-hidden="true">·</span>
                              <span>{formatBytes(src.sizeBytes)}</span>
                              {src.pagesDetected > 0 && (
                                <>
                                  <span aria-hidden="true">·</span>
                                  <span>{src.pagesDetected} pages</span>
                                </>
                              )}
                              <span aria-hidden="true">·</span>
                              <span
                                className={
                                  src.processingStatus === "processed"
                                    ? "text-emerald-300"
                                    : "text-amber-300"
                                }
                              >
                                {src.processingStatus === "processed"
                                  ? "Processed"
                                  : "Partial / low readability"}
                              </span>
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() =>
                              setDeleteTarget({
                                kind: "source",
                                id: src.id,
                                label: src.fileName,
                              })
                            }
                            className="p-2 rounded-lg text-zinc-400 hover:text-rose-300 shrink-0"
                            aria-label="Delete study material"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>

                        {src.summary && (
                          <p className="text-sm text-zinc-300 leading-relaxed">{src.summary}</p>
                        )}

                        <div className="flex flex-wrap items-center gap-2 pt-2">
                          <button
                            type="button"
                            onClick={() => setViewingSource(src)}
                            className="min-h-[36px] px-3 py-1.5 rounded-lg bg-white/[0.06] hover:bg-white/[0.09] text-xs font-medium text-zinc-200 inline-flex items-center gap-1.5"
                          >
                            <FileText className="w-3.5 h-3.5 text-blue-300" />
                            Inspect Extracted Text
                          </button>
                          <button
                            type="button"
                            onClick={() => onAskTutor(activeSubject.id)}
                            className="min-h-[36px] px-3 py-1.5 rounded-lg bg-white/[0.06] hover:bg-white/[0.09] text-xs font-medium text-blue-200 inline-flex items-center gap-1.5"
                          >
                            <MessageSquare className="w-3.5 h-3.5" />
                            Use in AI Tutor
                          </button>
                        </div>
                      </article>
                    ))
                  )}
                </div>
              )}
            </section>
          )}
        </div>
      )}

      {/* Subject Create/Edit Modal */}
      <Modal
        open={subjectModalOpen}
        onClose={() => setSubjectModalOpen(false)}
        title={editingSubject ? "Edit subject" : "Create new subject"}
      >
        <form onSubmit={handleSaveSubject} className="space-y-4">
          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-zinc-300">Subject name</label>
            <input
              type="text"
              required
              maxLength={80}
              placeholder="e.g., Organic Chemistry"
              value={subjTitle}
              onChange={(e) => setSubjTitle(e.target.value)}
              className="w-full rounded-xl bg-[#080A0E] border border-white/[0.11] px-3.5 py-2.5 text-sm text-zinc-100"
            />
          </div>
          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-zinc-300">Description (optional)</label>
            <textarea
              rows={2}
              maxLength={240}
              placeholder="Key modules, syllabus goals, or course code"
              value={subjDesc}
              onChange={(e) => setSubjDesc(e.target.value)}
              className="w-full rounded-xl bg-[#080A0E] border border-white/[0.11] px-3.5 py-2.5 text-sm text-zinc-100"
            />
          </div>
          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-zinc-300">Exam date (optional)</label>
            <input
              type="date"
              value={subjExam}
              onChange={(e) => setSubjExam(e.target.value)}
              className="w-full rounded-xl bg-[#080A0E] border border-white/[0.11] px-3.5 py-2.5 text-sm text-zinc-100"
            />
          </div>
          <div className="space-y-2">
            <label className="block text-xs font-medium text-zinc-300">Accent color</label>
            <div className="flex items-center gap-2.5">
              {SUBJECT_COLORS.map((hex) => (
                <button
                  key={hex}
                  type="button"
                  onClick={() => setSubjColor(hex)}
                  className={`w-8 h-8 rounded-full transition-transform ${
                    subjColor === hex ? "ring-2 ring-white ring-offset-2 ring-offset-[#0B1428] scale-110" : "opacity-75 hover:opacity-100"
                  }`}
                  style={{ backgroundColor: hex }}
                  aria-label={`Choose color ${hex}`}
                />
              ))}
            </div>
          </div>
          <div className="flex items-center justify-end gap-2.5 pt-3">
            <button
              type="button"
              onClick={() => setSubjectModalOpen(false)}
              className="px-4 py-2.5 rounded-xl text-sm font-medium text-zinc-300 hover:bg-white/[0.09]"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2.5 btn-royal text-sm font-semibold "
            >
              {editingSubject ? "Save Changes" : "Create Subject"}
            </button>
          </div>
        </form>
      </Modal>

      {/* Topic Create/Edit Modal */}
      <Modal
        open={topicModalOpen}
        onClose={() => setTopicModalOpen(false)}
        title={editingTopic ? "Edit chapter / topic" : "Add chapter / topic"}
        subtitle={activeSubject ? `Inside ${activeSubject.title}` : undefined}
      >
        <form onSubmit={handleSaveTopic} className="space-y-4">
          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-zinc-300">Title</label>
            <input
              type="text"
              required
              maxLength={120}
              placeholder="e.g., Chapter 4: Thermodynamics"
              value={topTitle}
              onChange={(e) => setTopTitle(e.target.value)}
              className="w-full rounded-xl bg-[#080A0E] border border-white/[0.11] px-3.5 py-2.5 text-sm text-zinc-100"
            />
          </div>
          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-zinc-300">Key formulas or notes</label>
            <textarea
              rows={3}
              maxLength={600}
              placeholder="Summarize concepts, formulas, or exam focus areas..."
              value={topNotes}
              onChange={(e) => setTopNotes(e.target.value)}
              className="w-full rounded-xl bg-[#080A0E] border border-white/[0.11] px-3.5 py-2.5 text-sm text-zinc-100"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-zinc-300">Estimated minutes</label>
              <input
                type="number"
                min={5}
                max={240}
                value={topMinutes}
                onChange={(e) => setTopMinutes(Number(e.target.value) || 30)}
                className="w-full rounded-xl bg-[#080A0E] border border-white/[0.11] px-3.5 py-2.5 text-sm font-mono tabular-nums text-zinc-100"
              />
            </div>
            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-zinc-300">Page ref (optional)</label>
              <input
                type="text"
                maxLength={40}
                placeholder="e.g., p. 43–60"
                value={topPageRef}
                onChange={(e) => setTopPageRef(e.target.value)}
                className="w-full rounded-xl bg-[#080A0E] border border-white/[0.11] px-3.5 py-2.5 text-sm font-mono text-zinc-100"
              />
            </div>
          </div>
          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-zinc-300">Status</label>
            <div className="grid grid-cols-3 gap-2">
              {(["not_started", "in_progress", "completed"] as TopicStatus[]).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setTopStatus(st)}
                  className={`py-2 px-2 rounded-xl text-xs font-medium border transition-colors ${
                    topStatus === st
                      ? "bg-blue-500/20 border-blue-400/50 text-blue-100"
                      : "bg-[#080A0E] border-white/[0.08] text-zinc-400 hover:text-zinc-200"
                  }`}
                >
                  {st === "not_started"
                    ? "Not Started"
                    : st === "in_progress"
                    ? "In Progress"
                    : "Completed"}
                </button>
              ))}
            </div>
          </div>
          <div className="flex items-center justify-end gap-2.5 pt-3">
            <button
              type="button"
              onClick={() => setTopicModalOpen(false)}
              className="px-4 py-2.5 rounded-xl text-sm font-medium text-zinc-300 hover:bg-white/[0.09]"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2.5 btn-royal text-sm font-semibold "
            >
              {editingTopic ? "Save Changes" : "Add Chapter"}
            </button>
          </div>
        </form>
      </Modal>

      {/* Review Extracted Document Modal */}
      <DocumentReviewModal
        extraction={pendingExtraction}
        subjectName={activeSubject?.title || "Subject"}
        onClose={() => setPendingExtraction(null)}
        onSave={(edited, addSelected) => {
          if (!activeSubject) return;
          onSaveExtractedDocument(activeSubject.id, edited, addSelected);
          setPendingExtraction(null);
          onNotify(
            addSelected
              ? `Saved "${edited.documentTitle}" and added selected topics.`
              : `Saved "${edited.documentTitle}".`,
            "success"
          );
        }}
      />

      {/* Inspect Extracted Source Modal */}
      <Modal
        open={Boolean(viewingSource)}
        onClose={() => setViewingSource(null)}
        title={viewingSource?.documentTitle || viewingSource?.fileName || "Study material"}
        subtitle={viewingSource ? `${viewingSource.fileName} · ${formatBytes(viewingSource.sizeBytes)}` : undefined}
        maxWidthClass="max-w-2xl"
      >
        {viewingSource && (
          <div className="space-y-4">
            {viewingSource.summary && (
              <div>
                <h4 className="text-xs font-medium text-zinc-400 mb-1">Summary</h4>
                <p className="text-sm text-zinc-200 leading-relaxed">{viewingSource.summary}</p>
              </div>
            )}
            {viewingSource.studyQuestions.length > 0 && (
              <div>
                <h4 className="text-xs font-medium text-zinc-400 mb-1">Study questions</h4>
                <ul className="list-disc pl-5 space-y-1 text-sm text-zinc-300">
                  {viewingSource.studyQuestions.map((q, idx) => (
                    <li key={idx}>{q}</li>
                  ))}
                </ul>
              </div>
            )}
            <div>
              <h4 className="text-xs font-medium text-zinc-400 mb-1">Extracted text</h4>
              <pre className="max-h-72 overflow-y-auto whitespace-pre-wrap rounded-xl bg-[#080A0E] border border-white/[0.08] p-3.5 font-mono text-xs text-zinc-300 leading-relaxed">
                {viewingSource.extractedText || "No extracted text stored."}
              </pre>
            </div>
          </div>
        )}
      </Modal>

      {/* Delete Confirmation */}
      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title={`Delete ${deleteTarget?.kind || "item"}?`}
        description={
          deleteTarget?.kind === "subject"
            ? `This permanently deletes "${deleteTarget.label}" along with its chapters, materials, flashcards, and tasks in this workspace.`
            : `This permanently deletes "${deleteTarget?.label}" from this workspace.`
        }
        confirmLabel="Delete"
        destructive
        onConfirm={() => {
          if (!deleteTarget) return;
          if (deleteTarget.kind === "subject") onDeleteSubject(deleteTarget.id);
          else if (deleteTarget.kind === "topic") onDeleteTopic(deleteTarget.id);
          else onDeleteSource(deleteTarget.id);
          onNotify(`Deleted "${deleteTarget.label}".`, "info");
        }}
      />
    </div>
  );
};
