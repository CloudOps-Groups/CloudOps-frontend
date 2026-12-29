import { apiFetch } from "./client";

export interface Chat {
  id: string;
  title: string;
  provider?: string | null;
  model?: string | null;
  created_at: string;
  updated_at: string;
}

export interface ChatMessage {
  id: string;
  chat_id: string;
  role: "user" | "assistant";
  content: string;
  created_at: string;
}

export interface SendChatMessageRequest {
  message: string;
  chatId?: string;
  model?: string;
  provider?: string;
  tools?: string[];
}

export interface RCARequest {
  symptom: string;
  service?: string;
  startedAt?: string;
  lookbackMinutes?: number;
  chatId?: string;
  model?: string;
  provider?: string;
}

export interface SendChatMessageResponse {
  response: string;
}

export async function getChats(): Promise<Chat[]> {
  const response = await apiFetch("/api/chats");

  const data = await response.json().catch(() => null);

  if (!response.ok) {
    throw new Error(
      data?.error ||
        `Failed to load chats (${response.status})`,
    );
  }

  if (!data || !Array.isArray(data.chats)) {
    throw new Error(
      "Chat history returned an invalid response.",
    );
  }

  return data.chats;
}

export async function createChat(
  provider?: string,
  model?: string,
): Promise<Chat> {
  const response = await apiFetch("/api/chats", {
    method: "POST",
    body: JSON.stringify({
      title: "New Chat",
      provider,
      model,
    }),
  });

  const data = await response.json().catch(() => null);

  if (!response.ok) {
    throw new Error(
      data?.error ||
        `Failed to create chat (${response.status})`,
    );
  }

  if (!data?.chat) {
    throw new Error(
      "Create chat returned an invalid response.",
    );
  }

  return data.chat;
}

export async function getChat(
  chatId: string,
): Promise<Chat> {
  const response = await apiFetch(
    `/api/chats/${encodeURIComponent(chatId)}`,
  );

  const data = await response.json().catch(() => null);

  if (!response.ok) {
    throw new Error(
      data?.error ||
        `Failed to load chat (${response.status})`,
    );
  }

  if (!data?.chat) {
    throw new Error(
      "Chat returned an invalid response.",
    );
  }

  return data.chat;
}

export async function getChatMessages(
  chatId: string,
): Promise<ChatMessage[]> {
  const response = await apiFetch(
    `/api/chats/${encodeURIComponent(chatId)}/messages`,
  );

  const data = await response.json().catch(() => null);

  if (!response.ok) {
    throw new Error(
      data?.error ||
        `Failed to load messages (${response.status})`,
    );
  }

  if (!data || !Array.isArray(data.messages)) {
    throw new Error(
      "Chat messages returned an invalid response.",
    );
  }

  return data.messages;
}

export async function addChatMessage(
  chatId: string,
  role: "user" | "assistant",
  content: string,
): Promise<ChatMessage> {
  const response = await apiFetch(
    `/api/chats/${encodeURIComponent(chatId)}/messages`,
    {
      method: "POST",
      body: JSON.stringify({
        role,
        content,
      }),
    },
  );

  const data = await response.json().catch(() => null);

  if (!response.ok) {
    throw new Error(
      data?.error ||
        `Failed to save message (${response.status})`,
    );
  }

  if (!data?.message) {
    throw new Error(
      "Save message returned an invalid response.",
    );
  }

  return data.message;
}

export async function updateChatTitle(
  chatId: string,
  title: string,
): Promise<Chat> {
  const response = await apiFetch(
    `/api/chats/${encodeURIComponent(chatId)}`,
    {
      method: "PATCH",
      body: JSON.stringify({
        title,
      }),
    },
  );

  const data = await response.json().catch(() => null);

  if (!response.ok) {
    throw new Error(
      data?.error ||
        `Failed to update chat title (${response.status})`,
    );
  }

  if (!data?.chat) {
    throw new Error(
      "Update chat title returned an invalid response.",
    );
  }

  return data.chat;
}

export async function generateChatTitle(
  chatId: string,
  message: string,
  provider?: string,
  model?: string,
): Promise<Chat> {
  const response = await apiFetch(
    `/api/chats/${encodeURIComponent(chatId)}/title`,
    {
      method: "POST",
      body: JSON.stringify({
        message,
        provider,
        model,
      }),
    },
  );

  const data = await response.json().catch(() => null);

  if (!response.ok) {
    throw new Error(
      data?.error ||
        data?.detail ||
        `Failed to generate chat title (${response.status})`,
    );
  }

  if (!data?.chat) {
    throw new Error(
      "Generate chat title returned an invalid response.",
    );
  }

  return data.chat;
}

export async function deleteChat(
  chatId: string,
): Promise<void> {
  const response = await apiFetch(
    `/api/chats/${encodeURIComponent(chatId)}`,
    {
      method: "DELETE",
    },
  );

  const data = await response.json().catch(() => null);

  if (!response.ok) {
    throw new Error(
      data?.error ||
        `Failed to delete chat (${response.status})`,
    );
  }

  if (!data?.success) {
    throw new Error(
      "Delete chat returned an invalid response.",
    );
  }
}

export async function sendChatMessage(
  request: SendChatMessageRequest,
  signal?: AbortSignal,
): Promise<string> {
  const response = await apiFetch("/api/chat", {
    method: "POST",
    body: JSON.stringify(request),
    signal,
  });

  const data = await response.json().catch(() => null);

  if (!response.ok) {
    throw new Error(
      data?.error ||
        data?.detail ||
        `Chat API failed with status ${response.status}`,
    );
  }

  if (
    !data ||
    typeof data.response !== "string"
  ) {
    throw new Error(
      "Chat API returned an invalid response.",
    );
  }

  return data.response;
}

export interface StreamChatHandlers {
  onToken?: (token: string) => void;
  onToolStart?: (tool: {
    id: string;
    name: string;
    provider?: string;
  }) => void;
  onToolResult?: (tool: {
    id: string;
    name: string;
    ok: boolean;
    summary?: string;
    durationMs?: number;
    provider?: string;
  }) => void;
  onStage?: (stage: { stage: string; message?: string }) => void;
  onEvidence?: (evidence: {
    source: string;
    tool: string;
    ok: boolean;
    summary: string;
  }) => void;
  onReport?: (report: string) => void;
}

async function consumeSSE(
  response: Response,
  handlers: StreamChatHandlers,
): Promise<string> {
  if (!response.body) {
    throw new Error(
      "Streaming responses are not supported by this browser.",
    );
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  const boundaryPattern = /\r?\n\r?\n/;
  const state: { finalResponse: string | null } = {
    finalResponse: null,
  };
  let buffer = "";
  let accumulated = "";
  let streamDone = false;

  const handleEventBlock = (block: string) => {
    const dataLines = block
      .split(/\r?\n/)
      .filter((line) => line.startsWith("data:"))
      .map((line) => line.slice(5).trimStart());

    if (dataLines.length === 0) {
      return;
    }

    let event: {
      type?: string;
      content?: unknown;
      id?: unknown;
      name?: unknown;
      ok?: unknown;
      response?: unknown;
      message?: unknown;
      stage?: unknown;
      source?: unknown;
      tool?: unknown;
      summary?: unknown;
      durationMs?: unknown;
      provider?: unknown;
      report?: unknown;
    };

    try {
      event = JSON.parse(dataLines.join("\n"));
    } catch {
      return;
    }

    switch (event?.type) {
      case "token": {
        if (typeof event.content === "string" && event.content.length > 0) {
          accumulated += event.content;
          handlers.onToken?.(event.content);
        }
        break;
      }
      case "tool_start": {
        handlers.onToolStart?.({
          id: typeof event.id === "string" ? event.id : "",
          name: typeof event.name === "string" ? event.name : "tool",
          provider: typeof event.provider === "string" ? event.provider : undefined,
        });
        break;
      }
      case "tool_result": {
        handlers.onToolResult?.({
          id: typeof event.id === "string" ? event.id : "",
          name: typeof event.name === "string" ? event.name : "tool",
          ok: event.ok !== false,
          summary: typeof event.summary === "string" ? event.summary : undefined,
          durationMs: typeof event.durationMs === "number" ? event.durationMs : undefined,
          provider: typeof event.provider === "string" ? event.provider : undefined,
        });
        break;
      }
      case "stage": {
        handlers.onStage?.({
          stage: typeof event.stage === "string" ? event.stage : "working",
          message: typeof event.message === "string" ? event.message : undefined,
        });
        break;
      }
      case "evidence": {
        handlers.onEvidence?.({
          source: typeof event.source === "string" ? event.source : "unknown",
          tool: typeof event.tool === "string" ? event.tool : "tool",
          ok: event.ok !== false,
          summary: typeof event.summary === "string" ? event.summary : "",
        });
        break;
      }
      case "report": {
        if (typeof event.report === "string") {
          state.finalResponse = event.report;
          handlers.onReport?.(event.report);
        }
        break;
      }
      case "done": {
        if (typeof event.response === "string") {
          state.finalResponse = event.response;
        }
        break;
      }
      case "error": {
        throw new Error(
          typeof event.message === "string" ? event.message : "AI stream failed",
        );
      }
    }
  };

  try {
    while (!streamDone) {
      const { done, value } = await reader.read();
      if (done) {
        streamDone = true;
        break;
      }
      buffer += decoder.decode(value, { stream: true });
      let match = boundaryPattern.exec(buffer);
      while (match) {
        const block = buffer.slice(0, match.index);
        buffer = buffer.slice(match.index + match[0].length);
        handleEventBlock(block);
        match = boundaryPattern.exec(buffer);
      }
    }
    buffer += decoder.decode();
    if (buffer.trim()) {
      handleEventBlock(buffer);
    }
  } finally {
    if (!streamDone) {
      await reader.cancel().catch(() => undefined);
    }
    reader.releaseLock();
  }

  return state.finalResponse ?? accumulated;
}

/**
 * Send a chat message and consume the backend's SSE stream.
 */
export async function streamChatMessage(
  request: SendChatMessageRequest,
  handlers: StreamChatHandlers = {},
  signal?: AbortSignal,
): Promise<string> {
  const response = await apiFetch("/api/chat/stream", {
    method: "POST",
    body: JSON.stringify(request),
    signal,
  });

  if (
    response.status === 404 ||
    response.status === 405 ||
    response.status === 501
  ) {
    const fallback = await sendChatMessage(request, signal);
    handlers.onToken?.(fallback);
    return fallback;
  }

  if (!response.ok) {
    const data = await response.json().catch(() => null);
    throw new Error(
      data?.error ||
        data?.detail ||
        `Chat API failed with status ${response.status}`,
    );
  }

  const contentType = response.headers.get("content-type") ?? "";
  if (!contentType.includes("text/event-stream")) {
    const data = await response.json().catch(() => null);
    if (!data || typeof data.response !== "string") {
      throw new Error("Chat API returned an invalid response.");
    }
    handlers.onToken?.(data.response);
    return data.response;
  }

  return consumeSSE(response, handlers);
}

export async function streamRCA(
  request: RCARequest,
  handlers: StreamChatHandlers = {},
  signal?: AbortSignal,
): Promise<string> {
  const response = await apiFetch("/api/rca/stream", {
    method: "POST",
    body: JSON.stringify(request),
    signal,
  });

  if (!response.ok) {
    const data = await response.json().catch(() => null);
    throw new Error(
      data?.error ||
        data?.detail ||
        `RCA API failed with status ${response.status}`,
    );
  }

  const contentType = response.headers.get("content-type") ?? "";
  if (!contentType.includes("text/event-stream")) {
    const data = await response.json().catch(() => null);
    throw new Error(data?.error || "RCA API returned an invalid response.");
  }

  return consumeSSE(response, handlers);
}
