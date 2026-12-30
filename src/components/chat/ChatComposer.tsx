"use client";

import {
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
} from "react";

import {
  ArrowUp,
  FileText,
  Image as ImageIcon,
  Plus,
  SearchCheck,
  Square,
  X,
} from "lucide-react";

import { Button } from "@/src/components/ui/button";
import { Textarea } from "@/src/components/ui/textarea";
import { ToolsSelector } from "@/src/components/tools/ToolsSelector";
import { ModelSelector } from "@/src/components/model-selector/ModelSelector";

import type { AIModel } from "@/src/lib/types/model";
import type { SendChatMessageRequest } from "@/src/lib/api/chat";
import { RCADialog, type RCAFormValue } from "@/src/components/chat/RCADialog";

interface ChatComposerProps {
  onSend: (request: SendChatMessageRequest) => void;
  onInvestigate?: (request: SendChatMessageRequest & RCAFormValue) => void;
  onStop?: () => void;
  disabled?: boolean;
  isGenerating?: boolean;
}

const MAX_ATTACHMENTS = 10;
const MAX_TEXTAREA_HEIGHT = 240;

export function ChatComposer({
  onSend,
  onInvestigate,
  onStop,
  disabled = false,
  isGenerating = false,
}: ChatComposerProps) {
  const [message, setMessage] = useState("");

  const [selectedModel, setSelectedModel] =
    useState<AIModel | null>(null);

  const [attachedFiles, setAttachedFiles] =
    useState<File[]>([]);
  const [rcaOpen, setRcaOpen] = useState(false);

  const fileInputRef =
    useRef<HTMLInputElement>(null);

  const textareaRef =
    useRef<HTMLTextAreaElement>(null);

  /*
   * The user can continue typing while the model
   * is generating.
   *
   * Sending is disabled until generation finishes.
   */
  const generating = isGenerating;

  const canSend =
    message.trim().length > 0 &&
    !generating &&
    !disabled &&
    selectedModel !== null;

  /*
   * Automatically resize the textarea.
   *
   * The textarea grows until 240px (~10 lines).
   * After that, only the textarea scrolls.
   */
  useEffect(() => {
    const textarea = textareaRef.current;

    if (!textarea) {
      return;
    }

    textarea.style.height = "48px";

    const newHeight = Math.min(
      textarea.scrollHeight,
      MAX_TEXTAREA_HEIGHT,
    );

    textarea.style.height = `${newHeight}px`;

    textarea.style.overflowY =
      textarea.scrollHeight > MAX_TEXTAREA_HEIGHT
        ? "auto"
        : "hidden";
  }, [message]);

  const handleSubmit = () => {
    const trimmedMessage = message.trim();

    if (
      !trimmedMessage ||
      generating ||
      disabled ||
      !selectedModel
    ) {
      return;
    }

    const request: SendChatMessageRequest = {
      message: trimmedMessage,
      model: selectedModel.id,
      provider: selectedModel.provider,
    };

    onSend(request);

    setMessage("");
  };

  const handleAddFiles = () => {
    if (
      generating ||
      disabled ||
      attachedFiles.length >= MAX_ATTACHMENTS
    ) {
      return;
    }

    fileInputRef.current?.click();
  };

  const handleFilesSelected = (
    event: ChangeEvent<HTMLInputElement>,
  ) => {
    const files = event.target.files;

    if (!files || files.length === 0) {
      return;
    }

    setAttachedFiles((current) => {
      const existingKeys = new Set(
        current.map(
          (file) =>
            `${file.name}-${file.size}-${file.lastModified}`,
        ),
      );

      const availableSlots =
        MAX_ATTACHMENTS - current.length;

      if (availableSlots <= 0) {
        return current;
      }

      const uniqueFiles = Array.from(files)
        .filter((file) => {
          const key = `${file.name}-${file.size}-${file.lastModified}`;

          return !existingKeys.has(key);
        })
        .slice(0, availableSlots);

      return [...current, ...uniqueFiles];
    });

    /*
     * Allow selecting the same file again later.
     */
    event.target.value = "";
  };

  const handleRemoveFile = (index: number) => {
    setAttachedFiles((current) =>
      current.filter(
        (_, fileIndex) => fileIndex !== index,
      ),
    );
  };

  const isImageFile = (file: File) =>
    file.type.startsWith("image/");

  return (
    <div className="shrink-0 px-2.5 pb-2.5 pt-2 sm:px-6 sm:pb-5 sm:pt-3">
      <div className="mx-auto w-full max-w-5xl">

        {/* =====================================================
            COMPOSER
            On mobile (< sm): Tools & Model float cleanly right
            above the top-right edge of the prompt box so the
            prompt box stays compact and sleek.
            On desktop (>= sm): Single unified bordered card
            with CSS grid placement (zero double-mounting!).
            ===================================================== */}

        <div className="flex flex-col sm:grid sm:grid-cols-[auto_1fr_auto] sm:items-center sm:rounded-2xl sm:border sm:bg-background sm:shadow-sm sm:transition-shadow sm:focus-within:border-foreground/20 sm:focus-within:shadow-md">

          {/* Mobile: sits directly above top-right of prompt box; Desktop: middle-right of toolbar */}
          <div className="order-1 mb-2 flex w-full min-w-0 items-center justify-end gap-1.5 sm:order-4 sm:col-start-2 sm:row-start-3 sm:mb-0 sm:w-auto sm:pb-2 sm:pr-1.5">
            <ToolsSelector />

            <ModelSelector
              value={selectedModel ?? undefined}
              onChange={(model) => {
                if (generating || disabled) {
                  return;
                }

                setSelectedModel(model ?? null);
              }}
            />
          </div>

          {/* Mobile bordered prompt box (transparent on desktop via sm:contents) */}
          <div className="order-2 rounded-2xl border bg-background shadow-sm transition-shadow focus-within:border-foreground/20 focus-within:shadow-md sm:contents">

            {/* ===================================================
                ATTACHMENT ROW
                =================================================== */}

            {attachedFiles.length > 0 && (
              <div className="border-b px-3 py-3 sm:order-1 sm:col-span-3">
                <div className="flex max-w-full gap-2 overflow-x-auto pb-1">
                  {attachedFiles.map((file, index) => (
                    <div
                      key={`${file.name}-${file.size}-${file.lastModified}`}
                      className="flex w-[220px] shrink-0 items-center gap-2 rounded-xl border bg-muted/40 px-2.5 py-2"
                    >
                      {/* File icon */}
                      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border bg-background">
                        {isImageFile(file) ? (
                          <ImageIcon className="h-4 w-4 text-muted-foreground" />
                        ) : (
                          <FileText className="h-4 w-4 text-muted-foreground" />
                        )}
                      </div>

                      {/* File information */}
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-xs font-medium">
                          {file.name}
                        </p>

                        <p className="text-[10px] text-muted-foreground">
                          {(file.size / 1024).toFixed(0)} KB
                        </p>
                      </div>

                      {/* Remove */}
                      <button
                        type="button"
                        disabled={generating || disabled}
                        onClick={() =>
                          handleRemoveFile(index)
                        }
                        className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-muted-foreground transition hover:bg-muted hover:text-foreground disabled:pointer-events-none disabled:opacity-50"
                        aria-label={`Remove ${file.name}`}
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* ===================================================
                TEXT AREA
                =================================================== */}

            <Textarea
              ref={textareaRef}
              value={message}
              disabled={disabled}
              onChange={(event) => {
                setMessage(event.target.value);
              }}
              onKeyDown={(event) => {
                if (
                  event.key === "Enter" &&
                  !event.shiftKey
                ) {
                  event.preventDefault();
                  handleSubmit();
                }
              }}
              placeholder={
                generating
                  ? "Type your next prompt..."
                  : "Ask CloudOps anything..."
              }
              className="min-h-[48px] max-h-[240px] resize-none overflow-y-hidden border-0 bg-transparent px-3.5 pb-1.5 pt-3 text-base leading-relaxed shadow-none focus-visible:ring-0 sm:order-2 sm:col-span-3 sm:min-h-[56px] sm:px-4 sm:py-4 sm:text-sm"
              rows={1}
            />

            {/* ===================================================
                COMPACT ACTION BAR
                =================================================== */}

            <div className="flex items-center justify-between gap-2 px-2 pb-2 pt-1 sm:contents">

              {/* Left controls */}
              <div className="flex shrink-0 items-center gap-1 sm:order-3 sm:col-start-1 sm:row-start-3 sm:pb-2 sm:pl-2">
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  disabled={
                    generating ||
                    disabled ||
                    attachedFiles.length >= MAX_ATTACHMENTS
                  }
                  className="h-8 w-8 shrink-0 rounded-lg"
                  aria-label="Add files or images"
                  onClick={handleAddFiles}
                >
                  <Plus className="h-4 w-4" />
                </Button>

                <Button
                  type="button"
                  variant="ghost"
                  disabled={generating || disabled || !selectedModel}
                  className="h-8 shrink-0 gap-1.5 rounded-lg px-2 text-xs font-medium text-muted-foreground hover:text-foreground sm:w-8 sm:px-0"
                  aria-label="Investigate incident"
                  title={
                    selectedModel
                      ? "Investigate incident (RCA)"
                      : "Select a model to run RCA"
                  }
                  onClick={() => setRcaOpen(true)}
                >
                  <SearchCheck className="h-4 w-4 shrink-0" />
                  <span className="sm:hidden">RCA</span>
                </Button>

                {attachedFiles.length > 0 && (
                  <span className="ml-0.5 inline-flex items-center rounded-full bg-muted px-1.5 py-0.5 text-[11px] font-medium tabular-nums text-muted-foreground">
                    {attachedFiles.length}/{MAX_ATTACHMENTS}
                  </span>
                )}

                <div
                  aria-hidden="true"
                  className="hidden h-4 w-px bg-border/70 sm:mx-1 sm:block"
                />
              </div>

              {/* Send / Stop button */}
              <Button
                type="button"
                size="icon"
                disabled={
                  generating ? !onStop : !canSend
                }
                onClick={
                  generating
                    ? onStop
                    : handleSubmit
                }
                className="h-8 w-8 shrink-0 rounded-lg sm:order-5 sm:col-start-3 sm:row-start-3 sm:mb-2 sm:mr-2"
                aria-label={
                  generating
                    ? "Stop generating"
                    : "Send message"
                }
              >
                {generating ? (
                  <Square className="h-3.5 w-3.5 fill-current" />
                ) : (
                  <ArrowUp className="h-4 w-4" />
                )}
              </Button>
            </div>
          </div>

          {/* ===================================================
              HIDDEN FILE INPUT
              =================================================== */}

          <input
            ref={fileInputRef}
            type="file"
            multiple
            accept="image/*,.pdf,.txt,.md,.csv,.json,.yaml,.yml,.log,.doc,.docx,.xls,.xlsx"
            className="hidden"
            onChange={handleFilesSelected}
          />
        </div>

        {/* =====================================================
            DISCLAIMER
            ===================================================== */}

        <p className="mt-2 px-2 text-center text-[10px] leading-4 text-muted-foreground sm:text-[11px]">
          CloudOps AI can make mistakes. Verify critical
          infrastructure information before taking action.
        </p>

        <RCADialog
          open={rcaOpen}
          onOpenChange={setRcaOpen}
          disabled={generating || disabled || !selectedModel}
          onSubmit={(value) => {
            if (!selectedModel || !onInvestigate) return;
            onInvestigate({
              message: value.symptom,
              model: selectedModel.id,
              provider: selectedModel.provider,
              ...value,
            });
          }}
        />
      </div>
    </div>
  );
}
