"use client";

import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Activity, MessageSquarePlus, PanelLeftOpen } from "lucide-react";

import { Sidebar } from "@/src/components/sidebar/Sidebar";
import { ChatArea } from "@/src/components/chat/ChatArea";
import { AuthGuard } from "@/src/components/auth/AuthGuard";
import { Button } from "@/src/components/ui/button";
import { useChats } from "@/src/lib/hooks/useChats";

function HomeContent() {
  const chatState = useChats();
  const resetChatRef = useRef<(() => void) | null>(null);
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const chatIdFromUrl = searchParams.get("chatId");
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);

  useEffect(() => {
    if (!chatIdFromUrl) return;
    if (chatIdFromUrl === chatState.currentChatId) return;
    void chatState.openChat(chatIdFromUrl);
  }, [chatIdFromUrl, chatState.currentChatId, chatState.openChat]);

  const setChatIdInUrl = useCallback((chatId: string | null) => {
    const params = new URLSearchParams(searchParams.toString());
    if (chatId) params.set("chatId", chatId);
    else params.delete("chatId");
    const query = params.toString();
    router.replace(query ? `${pathname}?${query}` : pathname);
  }, [pathname, router, searchParams]);

  const handleNewChat = useCallback(() => {
    setChatIdInUrl(null);
    resetChatRef.current?.();
    setMobileSidebarOpen(false);
  }, [setChatIdInUrl]);

  const handleChatSelect = useCallback((chatId: string) => {
    setChatIdInUrl(chatId);
    if (chatId !== chatState.currentChatId) {
      void chatState.openChat(chatId);
    }
    setMobileSidebarOpen(false);
  }, [chatState, setChatIdInUrl]);

  return (
    <main className="flex h-dvh overflow-hidden bg-background">
      <Sidebar
        chatState={chatState}
        onNewChat={handleNewChat}
        onChatSelect={handleChatSelect}
        mobileOpen={mobileSidebarOpen}
        onMobileClose={() => setMobileSidebarOpen(false)}
      />

      <section className="flex min-w-0 flex-1 flex-col">
        {/* Compact mobile header */}
        <header className="flex h-14 shrink-0 items-center justify-between border-b bg-background px-3 md:hidden">
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="h-9 w-9 rounded-lg"
            aria-label="Open conversations menu"
            onClick={() => setMobileSidebarOpen(true)}
          >
            <PanelLeftOpen className="h-5 w-5" />
          </Button>

          <div className="flex items-center gap-2">
            <div className="flex h-7 w-7 items-center justify-center rounded-lg border">
              <Activity className="h-4 w-4" />
            </div>
            <span className="text-sm font-semibold tracking-tight">
              CloudOps AI
            </span>
          </div>

          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="h-9 w-9 rounded-lg"
            aria-label="New chat"
            onClick={handleNewChat}
          >
            <MessageSquarePlus className="h-5 w-5" />
          </Button>
        </header>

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
      <Suspense fallback={<main className="flex h-dvh overflow-hidden" />}>
        <HomeContent />
      </Suspense>
    </AuthGuard>
  );
}
