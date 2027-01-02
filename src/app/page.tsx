"use client";

import { Suspense, useEffect, useRef } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";

import { Sidebar } from "@/src/components/sidebar/Sidebar";
import { ChatArea } from "@/src/components/chat/ChatArea";
import { AuthGuard } from "@/src/components/auth/AuthGuard";
import { useChats } from "@/src/lib/hooks/useChats";

function HomeContent() {
  const chatState = useChats();
  const resetChatRef = useRef<(() => void) | null>(null);
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const chatIdFromUrl = searchParams.get("chatId");

  useEffect(() => {
    if (!chatIdFromUrl) return;
    if (chatIdFromUrl === chatState.currentChatId) return;
    void chatState.openChat(chatIdFromUrl);
  }, [chatIdFromUrl, chatState.currentChatId, chatState.openChat]);

  const setChatIdInUrl = (chatId: string | null) => {
    const params = new URLSearchParams(searchParams.toString());
    if (chatId) params.set("chatId", chatId);
    else params.delete("chatId");
    const query = params.toString();
    router.replace(query ? `${pathname}?${query}` : pathname);
  };

  const handleNewChat = () => {
    setChatIdInUrl(null);
    resetChatRef.current?.();
  };

  const handleChatSelect = (chatId: string) => {
    setChatIdInUrl(chatId);
    if (chatId !== chatState.currentChatId) {
      void chatState.openChat(chatId);
    }
  };

  return (
    <main className="flex h-screen overflow-hidden">
      <Sidebar
        chatState={chatState}
        onNewChat={handleNewChat}
        onChatSelect={handleChatSelect}
      />

      <section className="flex min-w-0 flex-1 flex-col">
        <ChatArea
          chatState={chatState}
          onNewChatReady={(resetChat) => {
            resetChatRef.current = resetChat;
          }}
          onChatCreated={setChatIdInUrl}
        />
      </section>
    </main>
  );
}

export default function Home() {
  return (
    <AuthGuard>
      <Suspense fallback={<main className="flex h-screen overflow-hidden" />}>
        <HomeContent />
      </Suspense>
    </AuthGuard>
  );
}
