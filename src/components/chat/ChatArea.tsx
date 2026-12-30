"use client";

import {
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

import {
  Activity,
  ArrowDown,
  Check,
  CircleAlert,
  Loader2,
  XCircle,
} from "lucide-react";

import { ChatComposer } from "./ChatComposer";
import { ChatMessages } from "./ChatMessages";
import {
  ChatMessage,
  type ChatMessageData,
} from "./ChatMessage";
import { Button } from "@/src/components/ui/button";
import { Skeleton } from "@/src/components/ui/skeleton";

import {
  streamChatMessage,
  streamRCA,
  type RCARequest,
  type SendChatMessageRequest,
} from "@/src/lib/api/chat";

import type { useChats } from "@/src/lib/hooks/useChats";

type ChatState = ReturnType<typeof useChats>;

interface ChatAreaProps {
  chatState: ChatState;
  onNewChatReady?: (resetChat: () => void) => void;
  onChatCreated?: (chatId: string) => void;
}

interface ToolActivityItem {
  id: string;
  name: string;
  status: "running" | "done" | "error";
  summary?: string;
  provider?: string;
}

interface EvidenceItem {
  source: string;
  tool: string;
  ok: boolean;
  summary: string;
}

function formatToolName(name: string): string {
  const cleaned = name.replace(/[_-]+/g, " ").trim();

  if (!cleaned) {
    return "Tool";
  }

  return (
    cleaned.charAt(0).toUpperCase() + cleaned.slice(1)
  );
}

/**
 * Remove model thinking/reasoning blocks before
 * displaying or storing the final response.
 */
function cleanModelResponse(content: string): string {
  if (!content) {
    return content;
  }

  return content
    .replace(/<think>[\s\S]*?<\/think>/gi, "")
    .replace(/<thinking>[\s\S]*?<\/thinking>/gi, "")
    .replace(/<think>[\s\S]*$/gi, "")
    .replace(/<thinking>[\s\S]*$/gi, "")
    .trim();
}

function getErrorMessage(
  error: unknown,
  fallback: string,
): string {
  if (
    error instanceof Error &&
    error.message.trim()
  ) {
    return error.message.trim();
  }

  if (
    typeof error === "string" &&
    error.trim()
  ) {
    return error.trim();
  }

  return fallback;
}

export function ChatArea({
  chatState,
  onNewChatReady,
  onChatCreated,
}: ChatAreaProps) {
  const {
    currentChatId,
    messages: storedMessages,
    messagesLoading,
    messagesError,
    openChat,
    startNewChat,
    ensureChat,
    addOptimisticMessage,
    removeOptimisticMessage,
    saveMessage,
    generateTitle,
  } = chatState;

  const [isGenerating, setIsGenerating] = useState(false);
  const [streamingContent, setStreamingContent] =
    useState("");
  const [toolActivity, setToolActivity] = useState<
    ToolActivityItem[]
  >([]);
  const [evidenceItems, setEvidenceItems] = useState<EvidenceItem[]>([]);
  const [rcaStage, setRcaStage] = useState<string | null>(null);
  const [showScrollButton, setShowScrollButton] =
    useState(false);
  const [chatError, setChatError] = useState<{
    chatId: string | null;
    message: string;
  } | null>(null);

  const scrollContainerRef =
    useRef<HTMLDivElement>(null);

  const bottomRef =
    useRef<HTMLDivElement>(null);

  const streamingContentRef = useRef("");
  const streamingFrameRef = useRef<number | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const persistQueueRef = useRef<Promise<unknown>>(
    Promise.resolve(),
  );

  /*
   * Reset the current conversation.
   */
  useEffect(() => {
    onNewChatReady?.(() => {
      abortRef.current?.abort();
      abortRef.current = null;

      if (streamingFrameRef.current !== null) {
        window.cancelAnimationFrame(
          streamingFrameRef.current,
        );
        streamingFrameRef.current = null;
      }

      streamingContentRef.current = "";
      setStreamingContent("");
      setToolActivity([]);
      setEvidenceItems([]);
      setRcaStage(null);
      setChatError(null);
      startNewChat();
      setIsGenerating(false);
    });
  }, [onNewChatReady, startNewChat]);

  /*
   * Abort any in-flight generation when leaving the page.
   */
  useEffect(() => {
    return () => {
      abortRef.current?.abort();

      if (streamingFrameRef.current !== null) {
        window.cancelAnimationFrame(
          streamingFrameRef.current,
        );
      }
    };
  }, []);

  /*
   * Convert stored database messages into the format
   * required by ChatMessages.
   *
   * useMemo is important here.
   *
   * Without it, a new messages array would be created
   * on every render and could unnecessarily trigger
   * scrolling while the user is reading an older message.
   */
  const messages = useMemo<ChatMessageData[]>(
    () =>
      storedMessages.map((message) => ({
        id: message.id,
        role: message.role,
        content:
          message.role === "assistant"
            ? cleanModelResponse(message.content)
            : message.content,
      })),
    [storedMessages],
  );

  /*
   * Assistant text currently streaming from the model.
   * Thinking tags are stripped before display.
   */
  const streamingMessage = useMemo(() => {
    if (!streamingContent) {
      return "";
    }

    return cleanModelResponse(streamingContent);
  }, [streamingContent]);

  /*
   * Automatically scroll to the bottom when:
   *
   * - A conversation is opened
   * - Messages are loaded
   * - A new message is added
   *
   * It does NOT run simply because the component
   * re-rendered while the user is scrolling.
   */
  const visibleChatError =
    chatError && chatError.chatId === currentChatId
      ? chatError.message
      : null;

  const stageLabel = (() => {
    switch (rcaStage) {
      case "planning":
        return "Planning investigation";
      case "collecting_evidence":
        return "Collecting evidence";
      case "synthesizing":
        return "Analyzing evidence and writing report";
      default:
        return null;
    }
  })();

  useEffect(() => {
    if (messagesLoading) {
      return;
    }

    const container =
      scrollContainerRef.current;

    if (!container) {
      return;
    }

    const distanceFromBottom =
      container.scrollHeight -
      container.scrollTop -
      container.clientHeight;

    /*
     * Only automatically scroll if the user is
     * already reasonably close to the bottom.
     */
    if (distanceFromBottom < 180) {
      requestAnimationFrame(() => {
        container.scrollTo({
          top: container.scrollHeight,
          behavior: streamingContent ? "auto" : "smooth",
        });
      });
    }
  }, [
    messages.length,
    messagesLoading,
    streamingContent,
    visibleChatError,
    rcaStage,
    toolActivity.length,
  ]);

  /*
   * Detect whether the user has scrolled away
   * from the bottom.
   */
  function handleScroll() {
    const container =
      scrollContainerRef.current;

    if (!container) {
      return;
    }

    const distanceFromBottom =
      container.scrollHeight -
      container.scrollTop -
      container.clientHeight;

    setShowScrollButton(
      distanceFromBottom > 250,
    );
  }

  /*
   * Quickly return to the latest message.
   */
  function scrollToBottom() {
    const container = scrollContainerRef.current;

    if (container) {
      container.scrollTo({
        top: container.scrollHeight,
        behavior: "smooth",
      });
    } else {
      bottomRef.current?.scrollIntoView({
        behavior: "smooth",
        block: "end",
      });
    }

    setShowScrollButton(false);
  }

  /*
   * Queue message persistence so user/assistant messages are
   * inserted in conversational order even when the next turn
   * starts before the previous save finishes.
   */
  function queueSaveMessage(
    chatId: string,
    role: "user" | "assistant",
    content: string,
    optimisticId: string,
  ): Promise<unknown> {
    const savePromise =
      persistQueueRef.current.then(() =>
        saveMessage(
          chatId,
          role,
          content,
          optimisticId,
        ),
      );

    persistQueueRef.current = savePromise.catch(
      () => undefined,
    );

    return savePromise;
  }

  /*
   * Send a message to the selected provider/model.
   */
  const handleSendMessage = async (
    request: SendChatMessageRequest,
  ) => {
    const trimmedContent =
      request.message.trim();

    if (
      !trimmedContent ||
      isGenerating ||
      messagesLoading
    ) {
      return;
    }

    const isNewChat = storedMessages.length === 0;
    const optimisticUserId = addOptimisticMessage(
      "user",
      trimmedContent,
    );
    const previousSaves =
      persistQueueRef.current.catch(() => undefined);

    const abortController = new AbortController();
    let activeChatId: string | null = null;
    let chatPromise:
      | ReturnType<typeof ensureChat>
      | null = null;
    let userSavePromise: Promise<unknown> | null = null;

    abortRef.current = abortController;
    streamingContentRef.current = "";
    setStreamingContent("");
    setToolActivity([]);
    setEvidenceItems([]);
    setRcaStage(null);
    setChatError(null);
    setIsGenerating(true);

    try {
      /*
       * Create the database chat only when the
       * first message is actually sent.
       */
      chatPromise = ensureChat(
        request.provider,
        request.model,
      ).then((chat) => {
        onChatCreated?.(chat.id);
        return chat;
      });

      /*
       * Persist the user's message in the background so
       * streaming can start immediately. The title also
       * runs in the background for a new chat.
       */
      userSavePromise = chatPromise.then((chat) => {
        activeChatId = chat.id;

        if (isNewChat) {
          void generateTitle(
            chat.id,
            trimmedContent,
            request.provider,
            request.model,
          ).catch((error) => {
            console.error(
              "Failed to generate chat title:",
              error,
            );
          });
        }

        return queueSaveMessage(
          chat.id,
          "user",
          trimmedContent,
          optimisticUserId,
        );
      });

      void userSavePromise.catch((error) => {
        console.error(
          "Failed to save user message:",
          error,
        );
        removeOptimisticMessage(optimisticUserId);
      });

      /*
       * For an existing chat, wait for the readable chat id
       * and any earlier saves needed for context retrieval.
       * A brand-new chat has no prior context, so streaming
       * does not need to wait for chat creation or message
       * persistence.
       */
      let streamChatId: string | undefined;

      if (!isNewChat) {
        const chat = await chatPromise;
        activeChatId = chat.id;
        streamChatId = chat.id;

        await previousSaves;
      }

      /*
       * Stream the reply from the backend.
       */
      const response = await streamChatMessage(
        {
          ...request,
          chatId: streamChatId,
          message: trimmedContent,
        },
        {
          onToken: (token) => {
            streamingContentRef.current += token;

            if (streamingFrameRef.current === null) {
              streamingFrameRef.current =
                window.requestAnimationFrame(() => {
                  streamingFrameRef.current = null;
                  setStreamingContent(
                    streamingContentRef.current,
                  );
                });
            }
          },
          onToolStart: (tool) => {
            setToolActivity((current) => [
              ...current,
              {
                id: tool.id,
                name: tool.name,
                status: "running",
              },
            ]);
          },
          onToolResult: (tool) => {
            setToolActivity((current) => {
              for (
                let index = current.length - 1;
                index >= 0;
                index -= 1
              ) {
                const item = current[index];

                if (
                  item.id === tool.id &&
                  item.status === "running"
                ) {
                  const next = [...current];

                  next[index] = {
                    ...item,
                    status: tool.ok
                      ? "done"
                      : "error",
                  };

                  return next;
                }
              }

              return current;
            });
          },
        },
        abortController.signal,
      );

      /*
       * Remove any model reasoning/thinking
       * section before storing the response.
       */
      const cleanedResponse =
        cleanModelResponse(response);

      if (cleanedResponse) {
        const chat = await chatPromise;
        activeChatId = chat.id;

        /*
         * Show the final reply immediately and persist it
         * in the background after the queued user save.
         */
        const optimisticAssistantId =
          addOptimisticMessage(
            "assistant",
            cleanedResponse,
          );

        void queueSaveMessage(
          chat.id,
          "assistant",
          cleanedResponse,
          optimisticAssistantId,
        ).catch((saveError) => {
          console.error(
            "Failed to save assistant message:",
            saveError,
          );
          removeOptimisticMessage(
            optimisticAssistantId,
          );
        });
      }
    } catch (error) {
      if (abortController.signal.aborted) {
        /*
         * Keep whatever was generated before the
         * user pressed Stop.
         */
        const partial =
          cleanModelResponse(
            streamingContentRef.current,
          );

        if (partial) {
          const optimisticAssistantId =
            addOptimisticMessage("assistant", partial);

          void (async () => {
            try {
              const chat = chatPromise
                ? await chatPromise
                : activeChatId
                  ? { id: activeChatId }
                  : null;

              if (!chat) {
                throw new Error(
                  "Chat was not created",
                );
              }

              await queueSaveMessage(
                chat.id,
                "assistant",
                partial,
                optimisticAssistantId,
              );
            } catch (saveError) {
              console.error(
                "Failed to save stopped response:",
                saveError,
              );
              removeOptimisticMessage(
                optimisticAssistantId,
              );
            }
          })();
        }
      } else {
        console.error(
          "Failed to send chat message:",
          error,
        );

        const failedChatId =
          activeChatId ??
          (chatPromise
            ? await chatPromise
                .then((chat) => chat.id)
                .catch(() => null)
            : null) ??
          currentChatId;

        setChatError({
          chatId: failedChatId ?? null,
          message: getErrorMessage(
            error,
            "Failed to get a response. Please try again.",
          ),
        });

        if (!userSavePromise) {
          removeOptimisticMessage(optimisticUserId);
        }
      }
    } finally {
      if (streamingFrameRef.current !== null) {
        window.cancelAnimationFrame(
          streamingFrameRef.current,
        );
        streamingFrameRef.current = null;
      }

      if (abortRef.current === abortController) {
        abortRef.current = null;
      }

      streamingContentRef.current = "";
      setStreamingContent("");
      setToolActivity([]);
      setEvidenceItems([]);
      setRcaStage(null);
      setIsGenerating(false);
    }
  };

  const handleInvestigate = async (
    request: SendChatMessageRequest & {
      symptom: string;
      service?: string;
      lookbackMinutes: number;
    },
  ) => {
    const symptom = request.symptom.trim();
    if (!symptom || isGenerating || messagesLoading) return;

    const isNewChat = storedMessages.length === 0;
    const userText = `Investigate incident (RCA)\n\nSymptom: ${symptom}${request.service ? `\nService: ${request.service}` : ""}\nLookback: ${request.lookbackMinutes} minutes`;
    const optimisticUserId = addOptimisticMessage("user", userText);
    const previousSaves = persistQueueRef.current.catch(() => undefined);

    const abortController = new AbortController();
    let activeChatId: string | null = null;
    let chatPromise: ReturnType<typeof ensureChat> | null = null;
    let userSavePromise: Promise<unknown> | null = null;

    abortRef.current = abortController;
    streamingContentRef.current = "";
    setStreamingContent("");
    setToolActivity([]);
    setEvidenceItems([]);
    setRcaStage("planning");
    setChatError(null);
    setIsGenerating(true);

    try {
      chatPromise = ensureChat(request.provider, request.model).then((chat) => {
        onChatCreated?.(chat.id);
        return chat;
      });

      userSavePromise = chatPromise.then((chat) => {
        activeChatId = chat.id;
        if (isNewChat) {
          void generateTitle(chat.id, symptom, request.provider, request.model).catch((error) => {
            console.error("Failed to generate chat title:", error);
          });
        }
        return queueSaveMessage(chat.id, "user", userText, optimisticUserId);
      });

      void userSavePromise.catch((error) => {
        console.error("Failed to save user message:", error);
        removeOptimisticMessage(optimisticUserId);
      });

      let streamChatId: string | undefined;
      if (!isNewChat) {
        const chat = await chatPromise;
        activeChatId = chat.id;
        streamChatId = chat.id;
        await previousSaves;
      }

      const report = await streamRCA(
        {
          symptom,
          service: request.service,
          lookbackMinutes: request.lookbackMinutes,
          chatId: streamChatId,
          model: request.model,
          provider: request.provider,
        },
        {
          onStage: (stage) => setRcaStage(stage.stage),
          onToken: (token) => {
            streamingContentRef.current += token;
            if (streamingFrameRef.current === null) {
              streamingFrameRef.current = window.requestAnimationFrame(() => {
                streamingFrameRef.current = null;
                setStreamingContent(streamingContentRef.current);
              });
            }
          },
          onToolStart: (tool) => {
            setToolActivity((current) => [
              ...current,
              { id: tool.id, name: tool.name, status: "running", provider: tool.provider },
            ]);
          },
          onToolResult: (tool) => {
            setToolActivity((current) => {
              for (let index = current.length - 1; index >= 0; index -= 1) {
                const item = current[index];
                if (item.id === tool.id && item.status === "running") {
                  const next = [...current];
                  next[index] = { ...item, status: tool.ok ? "done" : "error", summary: tool.summary };
                  return next;
                }
              }
              return current;
            });
          },
          onEvidence: (evidence) => {
            setEvidenceItems((current) => [...current, evidence].slice(-30));
          },
        },
        abortController.signal,
      );

      const cleanedResponse = cleanModelResponse(report);
      if (cleanedResponse) {
        const chat = await chatPromise;
        activeChatId = chat.id;
        const optimisticAssistantId = addOptimisticMessage("assistant", cleanedResponse);
        void queueSaveMessage(chat.id, "assistant", cleanedResponse, optimisticAssistantId).catch((saveError) => {
          console.error("Failed to save assistant message:", saveError);
          removeOptimisticMessage(optimisticAssistantId);
        });
      }
    } catch (error) {
      if (abortController.signal.aborted) {
        const partial = cleanModelResponse(streamingContentRef.current);
        if (partial) {
          const optimisticAssistantId = addOptimisticMessage("assistant", partial);
          void (async () => {
            try {
              const chat = chatPromise ? await chatPromise : activeChatId ? { id: activeChatId } : null;
              if (!chat) throw new Error("Chat was not created");
              await queueSaveMessage(chat.id, "assistant", partial, optimisticAssistantId);
            } catch (saveError) {
              console.error("Failed to save stopped response:", saveError);
              removeOptimisticMessage(optimisticAssistantId);
            }
          })();
        }
      } else {
        console.error("Failed to investigate incident:", error);
        const failedChatId =
          activeChatId ??
          (chatPromise ? await chatPromise.then((chat) => chat.id).catch(() => null) : null) ??
          currentChatId;
        setChatError({
          chatId: failedChatId ?? null,
          message: getErrorMessage(error, "Failed to investigate the incident. Please try again."),
        });
        if (!userSavePromise) {
          removeOptimisticMessage(optimisticUserId);
        }
      }
    } finally {
      if (streamingFrameRef.current !== null) {
        window.cancelAnimationFrame(streamingFrameRef.current);
        streamingFrameRef.current = null;
      }
      if (abortRef.current === abortController) {
        abortRef.current = null;
      }
      streamingContentRef.current = "";
      setStreamingContent("");
      setToolActivity([]);
      setEvidenceItems([]);
      setRcaStage(null);
      setIsGenerating(false);
    }
  };

  const handleStopGeneration = () => {
    abortRef.current?.abort();
  };

  return (
    <section className="relative flex min-h-0 flex-1 flex-col bg-background">
      {/* =====================================================
          CHAT CONTENT
          ===================================================== */}

      <div
        ref={scrollContainerRef}
        onScroll={handleScroll}
        className="min-h-0 flex-1 overflow-y-auto overflow-x-hidden"
      >
        {/* ===================================================
            LOADING EXISTING CHAT (SKELETON)
            =================================================== */}

        {messagesLoading ? (
          <div
            className="mx-auto w-full max-w-5xl space-y-6 px-3 py-6 sm:px-6"
            aria-busy="true"
            aria-label="Loading conversation"
          >
            {/* Simulated user prompt */}
            <div className="flex justify-end">
              <div className="w-[72%] space-y-2 rounded-2xl bg-muted/40 px-4 py-3 sm:w-[48%]">
                <Skeleton className="h-3.5 w-full" />
                <Skeleton className="h-3.5 w-2/3" />
              </div>
            </div>

            {/* Simulated assistant response */}
            <div className="space-y-3">
              <div className="flex items-center gap-2.5">
                <Skeleton className="h-7 w-7 rounded-lg" />
                <Skeleton className="h-3.5 w-24" />
              </div>
              <div className="space-y-2">
                <Skeleton className="h-3.5 w-full" />
                <Skeleton className="h-3.5 w-[94%]" />
                <Skeleton className="h-3.5 w-[86%]" />
              </div>
              <Skeleton className="h-24 w-full rounded-xl" />
              <div className="space-y-2">
                <Skeleton className="h-3.5 w-[78%]" />
                <Skeleton className="h-3.5 w-[60%]" />
              </div>
            </div>

            {/* Second simulated user prompt */}
            <div className="flex justify-end">
              <div className="w-[60%] rounded-2xl bg-muted/40 px-4 py-3 sm:w-[38%]">
                <Skeleton className="h-3.5 w-4/5" />
              </div>
            </div>

            {/* Second simulated assistant response */}
            <div className="space-y-2.5">
              <Skeleton className="h-3.5 w-[92%]" />
              <Skeleton className="h-3.5 w-[80%]" />
              <Skeleton className="h-3.5 w-[55%]" />
            </div>
          </div>
        ) : messagesError ? (
          /* =================================================
             FAILED TO LOAD CONVERSATION
             ================================================= */

          <div className="mx-auto flex min-h-full w-full max-w-5xl items-center justify-center px-3 py-10 sm:px-6">
            <div className="w-full max-w-md rounded-2xl border border-destructive/30 bg-destructive/5 p-5 text-center">
              <CircleAlert className="mx-auto h-6 w-6 text-destructive" />
              <p className="mt-3 text-sm font-medium text-foreground">
                Failed to load conversation
              </p>
              <p className="mt-1 text-xs leading-5 text-muted-foreground">
                {messagesError}
              </p>
              {currentChatId && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="mt-4"
                  onClick={() => void openChat(currentChatId)}
                >
                  Try again
                </Button>
              )}
            </div>
          </div>
        ) : messages.length === 0 ? (
          /* =================================================
             NEW / EMPTY CHAT
             ================================================= */

          <div className="flex min-h-full items-center justify-center px-4 py-10 sm:px-6">
            <div className="flex max-w-2xl flex-col items-center text-center">
              <div className="mb-5 flex h-14 w-14 items-center justify-center rounded-2xl border bg-muted/30">
                <Activity className="h-7 w-7" />
              </div>

              <h1 className="text-xl font-semibold tracking-tight sm:text-2xl">
                How can I help you?
              </h1>

              <p className="mt-2 max-w-lg text-sm leading-6 text-muted-foreground">
                Ask CloudOps AI anything about your
                cloud infrastructure, DevOps, or
                development.
              </p>
            </div>
          </div>
        ) : (
          /* =================================================
             EXISTING CONVERSATION
             ================================================= */

          <div className="w-full py-4 sm:py-6">
            <ChatMessages
              messages={messages}
            />

            {/* =============================================
                RCA STATUS
                ============================================= */}

            {isGenerating && (stageLabel || evidenceItems.length > 0) && (
              <div className="mx-auto mb-4 w-full max-w-5xl px-3 sm:px-6">
                <div className="rounded-2xl border bg-muted/20 p-3.5 sm:p-4">
                  {stageLabel && (
                    <div className="mb-3 flex items-center gap-2 text-sm font-medium">
                      <Loader2 className="h-4 w-4 shrink-0 animate-spin text-muted-foreground" />
                      <span>{stageLabel}</span>
                    </div>
                  )}

                  {evidenceItems.length > 0 && (
                    <div className="space-y-2">
                      <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                        Evidence collected
                      </p>
                      {evidenceItems.slice(-6).map((item, index) => (
                        <div
                          key={`${item.source}-${item.tool}-${index}`}
                          className="rounded-lg border bg-background/70 px-3 py-2 text-xs"
                        >
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-medium">{item.source}</span>
                            <span className="text-muted-foreground">{item.tool}</span>
                            <span className={item.ok ? "text-emerald-600 dark:text-emerald-400" : "text-destructive"}>
                              {item.ok ? "ok" : "failed"}
                            </span>
                          </div>
                          {item.summary && (
                            <p className="mt-1 line-clamp-3 text-muted-foreground">
                              {item.summary}
                            </p>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* =============================================
                TOOL ACTIVITY
                ============================================= */}

            {isGenerating && toolActivity.length > 0 && (
              <div className="mx-auto w-full max-w-5xl px-3 pt-2 sm:px-6">
                <div className="flex flex-wrap gap-2">
                  {toolActivity.map((tool, index) => (
                    <div
                      key={`${tool.id}-${index}`}
                      className="flex items-center gap-1.5 rounded-full border bg-muted/30 px-2.5 py-1 text-[11px] text-muted-foreground"
                    >
                      {tool.status === "running" ? (
                        <Loader2 className="h-3 w-3 shrink-0 animate-spin" />
                      ) : tool.status === "done" ? (
                        <Check className="h-3 w-3 shrink-0 text-emerald-500" />
                      ) : (
                        <XCircle className="h-3 w-3 shrink-0 text-destructive" />
                      )}

                      <span className="font-medium text-foreground/80">
                        {formatToolName(tool.name)}
                      </span>

                      <span className="text-muted-foreground/70">
                        {tool.status === "running"
                          ? "running"
                          : tool.status === "done"
                            ? "done"
                            : "failed"}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* =============================================
                STREAMING RESPONSE
                ============================================= */}

            {streamingMessage && (
              <ChatMessage
                message={{
                  id: "streaming-assistant",
                  role: "assistant",
                  content: streamingMessage,
                }}
              />
            )}

            {/* =============================================
                MODEL GENERATING INDICATOR
                ============================================= */}

            {isGenerating && !streamingMessage && (
              <div
                className="mx-auto w-full max-w-5xl px-3 py-4 sm:px-6 sm:py-5"
                role="status"
                aria-live="polite"
              >
                <div className="flex items-start gap-3">
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border bg-muted/40">
                    <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
                  </div>

                  <div className="min-w-0 flex-1 space-y-2.5 pt-1">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-medium text-foreground/80">
                        {stageLabel
                          ? stageLabel
                          : toolActivity.some((tool) => tool.status === "running")
                            ? "Running tools"
                            : "CloudOps AI is thinking"}
                      </span>

                      <span className="flex gap-1" aria-hidden="true">
                        <span className="h-1 w-1 animate-bounce rounded-full bg-muted-foreground/60 [animation-delay:-0.3s]" />
                        <span className="h-1 w-1 animate-bounce rounded-full bg-muted-foreground/60 [animation-delay:-0.15s]" />
                        <span className="h-1 w-1 animate-bounce rounded-full bg-muted-foreground/60" />
                      </span>
                    </div>

                    <div className="max-w-xl space-y-2">
                      <Skeleton className="h-3 w-full" />
                      <Skeleton className="h-3 w-3/4" />
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* =============================================
                ERROR MESSAGE
                ============================================= */}

            {visibleChatError && !isGenerating && (
              <div
                role="alert"
                className="mx-auto w-full max-w-5xl px-3 py-4 sm:px-6"
              >
                <div className="flex items-start gap-3 rounded-2xl border border-destructive/30 bg-destructive/5 px-4 py-3">
                  <CircleAlert className="mt-0.5 h-4 w-4 shrink-0 text-destructive" />

                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium text-destructive">
                      Couldn&apos;t get a response
                    </p>

                    <p className="mt-1 whitespace-pre-wrap break-words text-sm leading-6 text-foreground/80">
                      {visibleChatError}
                    </p>
                  </div>
                </div>
              </div>
            )}

            {/* Scroll target */}
            <div
              ref={bottomRef}
              className="h-1"
            />
          </div>
        )}
      </div>

      {/* =====================================================
          MESSAGE COMPOSER + FLOATING SCROLL BUTTON
          ===================================================== */}

      <div className="relative shrink-0">
        {showScrollButton &&
          !messagesLoading &&
          !messagesError && (
            <button
              type="button"
              onClick={scrollToBottom}
              aria-label="Go to latest message"
              className="absolute -top-12 right-4 z-20 flex h-9 w-9 items-center justify-center rounded-full border bg-background/95 shadow-md backdrop-blur transition hover:bg-muted sm:right-6"
            >
              <ArrowDown className="h-4 w-4" />
            </button>
          )}

        <ChatComposer
          onSend={handleSendMessage}
          onInvestigate={handleInvestigate}
          onStop={handleStopGeneration}
          disabled={messagesLoading}
          isGenerating={isGenerating}
        />
      </div>
    </section>
  );
}