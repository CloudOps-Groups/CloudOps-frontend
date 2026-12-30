"use client";

import { useCallback, useRef, useState } from "react";
import { Activity, MessageSquarePlus, PanelLeftOpen } from "lucide-react";

import { Sidebar } from "@/src/components/sidebar/Sidebar";
import { ChatArea } from "@/src/components/chat/ChatArea";
import { AuthGuard } from "@/src/components/auth/AuthGuard";
import { Button } from "@/src/components/ui/button";
import { useChats } from "@/src/lib/hooks/useChats";

export default function Home() {
  const chatState = useChats();
  const resetChatRef = useRef<(() => void) | null>(null);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);

  const handleNewChat = useCallback(() => {
    resetChatRef.current?.();
    setMobileSidebarOpen(false);
  }, []);

  const handleChatSelect = useCallback(() => {
    setMobileSidebarOpen(false);
  }, []);

  return (
    <AuthGuard>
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
          />
        </section>
      </main>
    </AuthGuard>
  );
}
