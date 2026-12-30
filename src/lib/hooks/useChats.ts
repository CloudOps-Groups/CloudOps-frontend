"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";

import {
  addChatMessage,
  createChat,
  deleteChat,
  generateChatTitle,
  getChatMessages,
  getChats,
  updateChatTitle,
  type Chat,
  type ChatMessage,
} from "@/src/lib/api/chat";

export function useChats() {
  const [chats, setChats] = useState<Chat[]>([]);
  const [currentChatId, setCurrentChatId] =
    useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>(
    [],
  );

  const [loading, setLoading] = useState(true);
  const [messagesLoading, setMessagesLoading] =
    useState(false);
  const [error, setError] = useState<string | null>(
    null,
  );
  const [messagesError, setMessagesError] = useState<string | null>(
    null,
  );

  const openChatRequestRef = useRef(0);

  const loadChats = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);

      const result = await getChats();
      setChats(result);
    } catch (error) {
      setError(
        error instanceof Error
          ? error.message
          : "Failed to load chats",
      );
    } finally {
      setLoading(false);
    }
  }, []);

  const openChat = useCallback(
    async (chatId: string) => {
      const requestId = ++openChatRequestRef.current;

      try {
        setMessagesLoading(true);
        setMessagesError(null);
        setCurrentChatId(chatId);
        setMessages([]);

        const result = await getChatMessages(chatId);

        if (requestId !== openChatRequestRef.current) {
          return;
        }

        setMessages(result);
      } catch (error) {
        if (requestId !== openChatRequestRef.current) {
          return;
        }

        setMessagesError(
          error instanceof Error
            ? error.message
            : "Failed to load chat messages",
        );
        setMessages([]);
      } finally {
        if (requestId === openChatRequestRef.current) {
          setMessagesLoading(false);
        }
      }
    },
    [],
  );

  const startNewChat = useCallback(() => {
    openChatRequestRef.current += 1;
    setCurrentChatId(null);
    setMessages([]);
    setMessagesError(null);
    setMessagesLoading(false);
  }, []);

  const ensureChat = useCallback(
    async (
      provider?: string,
      model?: string,
    ): Promise<Chat> => {
      if (currentChatId) {
        const existingChat =
          chats.find(
            (chat) => chat.id === currentChatId,
          );

        if (existingChat) {
          return existingChat;
        }
      }

      const chat = await createChat(
        provider,
        model,
      );

      setChats((current) => [
        chat,
        ...current,
      ]);

      setCurrentChatId(chat.id);

      return chat;
    },
    [currentChatId, chats],
  );

  const addOptimisticMessage = useCallback(
    (
      role: "user" | "assistant",
      content: string,
    ) => {
      const optimisticId = `pending-${Date.now()}-${Math.random()
        .toString(36)
        .slice(2)}`;

      setMessages((current) => [
        ...current,
        {
          id: optimisticId,
          chat_id: currentChatId ?? "",
          role,
          content,
          created_at: new Date().toISOString(),
        },
      ]);

      return optimisticId;
    },
    [currentChatId],
  );

  const removeOptimisticMessage = useCallback(
    (optimisticId: string) => {
      setMessages((current) =>
        current.filter(
          (message) => message.id !== optimisticId,
        ),
      );
    },
    [],
  );

  const saveMessage = useCallback(
    async (
      chatId: string,
      role: "user" | "assistant",
      content: string,
      optimisticId?: string,
    ) => {
      const message = await addChatMessage(
        chatId,
        role,
        content,
      );

      setMessages((current) => {
        if (optimisticId) {
          const optimisticIndex = current.findIndex(
            (item) => item.id === optimisticId,
          );

          if (optimisticIndex === -1) {
            return current;
          }

          const next = [...current];
          next[optimisticIndex] = message;
          return next;
        }

        if (
          current.some(
            (item) => item.id === message.id,
          )
        ) {
          return current;
        }

        return [...current, message];
      });

      return message;
    },
    [],
  );

  const generateTitle = useCallback(
    async (
      chatId: string,
      message: string,
      provider?: string,
      model?: string,
    ) => {
      const updatedChat = await generateChatTitle(
        chatId,
        message,
        provider,
        model,
      );

      setChats((current) =>
        current.map((chat) =>
          chat.id === chatId
            ? updatedChat
            : chat,
        ),
      );

      return updatedChat;
    },
    [],
  );

  const editChatTitle = useCallback(
    async (
      chatId: string,
      title: string,
    ) => {
      const updatedChat =
        await updateChatTitle(
          chatId,
          title,
        );

      setChats((current) =>
        current.map((chat) =>
          chat.id === chatId
            ? updatedChat
            : chat,
        ),
      );

      return updatedChat;
    },
    [],
  );

  const removeChat = useCallback(
    async (chatId: string) => {
      await deleteChat(chatId);

      setChats((current) =>
        current.filter(
          (chat) => chat.id !== chatId,
        ),
      );

      if (currentChatId === chatId) {
        setCurrentChatId(null);
        setMessages([]);
      }
    },
    [currentChatId],
  );

  useEffect(() => {
    loadChats();
  }, [loadChats]);

  return {
    chats,
    currentChatId,
    messages,
    loading,
    messagesLoading,
    error,
    messagesError,
    loadChats,
    openChat,
    startNewChat,
    ensureChat,
    addOptimisticMessage,
    removeOptimisticMessage,
    saveMessage,
    generateTitle,
    editChatTitle,
    removeChat,
  };
}