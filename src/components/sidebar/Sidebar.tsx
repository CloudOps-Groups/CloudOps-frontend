"use client";

import {
  Activity,
  Ellipsis,
  Loader2,
  LogOut,
  MessageSquarePlus,
  PanelLeftClose,
  PanelLeftOpen,
  Pencil,
  Settings,
  Trash2,
  UserCircle,
  X,
} from "lucide-react";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

import { Button } from "@/src/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/src/components/ui/dropdown-menu";
import { Skeleton } from "@/src/components/ui/skeleton";
import { ThemeToggle } from "@/src/components/theme/ThemeToggle";
import { supabase } from "@/src/lib/supabase/client";
import type { useChats } from "@/src/lib/hooks/useChats";

type ChatState = ReturnType<typeof useChats>;

interface SidebarProps {
  chatState: ChatState;
  onNewChat?: () => void;
  onChatSelect?: (chatId: string) => void;
  mobileOpen?: boolean;
  onMobileClose?: () => void;
}

export function Sidebar({
  chatState,
  onNewChat,
  onChatSelect,
  mobileOpen = false,
  onMobileClose,
}: SidebarProps) {
  const router = useRouter();

  const {
    chats,
    currentChatId,
    loading: chatsLoading,
    error: chatsError,
    openChat,
    editChatTitle,
    removeChat,
  } = chatState;

  const [email, setEmail] = useState<string | null>(null);
  const [editingChatId, setEditingChatId] = useState<string | null>(null);
  const [editingTitle, setEditingTitle] = useState("");
  const [savingChatId, setSavingChatId] = useState<string | null>(null);
  const [deletingChatId, setDeletingChatId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [collapsed, setCollapsed] = useState(false);

  useEffect(() => {
    async function loadUser() {
      const {
        data: { user },
      } = await supabase.auth.getUser();

      setEmail(user?.email ?? null);
    }

    loadUser();
  }, []);

  useEffect(() => {
    if (!mobileOpen) {
      return;
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        onMobileClose?.();
      }
    }

    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [mobileOpen, onMobileClose]);

  async function handleSignOut() {
    await supabase.auth.signOut();
    router.replace("/login");
  }

  async function handleChatSelect(chatId: string) {
    setActionError(null);

    if (chatId === currentChatId) {
      onChatSelect?.(chatId);
      return;
    }

    onChatSelect?.(chatId);
    await openChat(chatId);
  }

  function handleEditStart(chatId: string, title: string) {
    setActionError(null);
    setEditingChatId(chatId);
    setEditingTitle(title);
  }

  async function handleEditSave() {
    if (!editingChatId || savingChatId) {
      return;
    }

    const title = editingTitle.trim();

    if (!title) {
      return;
    }

    setSavingChatId(editingChatId);
    setActionError(null);

    try {
      await editChatTitle(editingChatId, title);
      setEditingChatId(null);
      setEditingTitle("");
    } catch (error) {
      console.error("Failed to update chat title:", error);
      setActionError("Could not rename chat. Please try again.");
    } finally {
      setSavingChatId(null);
    }
  }

  function handleEditCancel() {
    setEditingChatId(null);
    setEditingTitle("");
  }

  async function handleDeleteChat(chatId: string) {
    if (deletingChatId) {
      return;
    }

    setDeletingChatId(chatId);
    setActionError(null);

    try {
      await removeChat(chatId);

      if (chatId === currentChatId) {
        onNewChat?.();
      }
    } catch (error) {
      console.error("Failed to delete chat:", error);
      setActionError("Could not delete chat. Please try again.");
    } finally {
      setDeletingChatId(null);
    }
  }

  // On mobile drawer, always render expanded content.
  const isCompact = collapsed && !mobileOpen;

  return (
    <>
      {/* Mobile backdrop */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/40 backdrop-blur-[1px] transition-opacity md:hidden"
          onClick={onMobileClose}
          aria-hidden="true"
        />
      )}

      <aside
        className={[
          "fixed inset-y-0 left-0 z-50 flex h-dvh w-[min(18rem,85vw)] shrink-0 flex-col border-r bg-background transition-transform duration-200 ease-out",
          mobileOpen ? "translate-x-0 shadow-xl" : "-translate-x-full",
          "md:static md:z-auto md:translate-x-0 md:shadow-none md:transition-[width]",
          collapsed ? "md:w-16" : "md:w-72",
        ].join(" ")}
      >
        {/* Header */}
        <div
          className={`flex h-16 shrink-0 items-center border-b ${
            isCompact ? "justify-center px-2" : "justify-between px-4"
          }`}
        >
          {!isCompact && (
            <div className="flex items-center gap-2">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl border">
                <Activity className="h-5 w-5" />
              </div>

              <span className="font-semibold tracking-tight">CloudOps AI</span>
            </div>
          )}

          {/* Close button (mobile) */}
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="h-9 w-9 md:hidden"
            aria-label="Close conversations menu"
            onClick={onMobileClose}
          >
            <X className="h-4 w-4" />
          </Button>

          {/* Collapse toggle (desktop) */}
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="hidden h-8 w-8 md:inline-flex"
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            onClick={() => setCollapsed((value) => !value)}
          >
            {collapsed ? (
              <PanelLeftOpen className="h-4 w-4" />
            ) : (
              <PanelLeftClose className="h-4 w-4" />
            )}
          </Button>
        </div>

        {/* New Chat */}
        <div className="shrink-0 p-3">
          <Button
            type="button"
            variant="outline"
            aria-label={isCompact ? "New Chat" : undefined}
            className={`w-full gap-2 ${
              isCompact ? "justify-center px-0" : "justify-start"
            }`}
            onClick={onNewChat}
          >
            <MessageSquarePlus className="h-4 w-4 shrink-0" />
            {!isCompact && "New Chat"}
          </Button>
        </div>

        {/* Recent Conversations */}
        {!isCompact ? (
          <div className="min-h-0 flex-1 overflow-y-auto px-3 pb-2">
            <p className="px-2 pb-2 text-xs font-medium text-muted-foreground">
              Recent conversations
            </p>

            {actionError && (
              <div className="mx-1 mb-2 rounded-lg border border-destructive/30 bg-destructive/5 px-2.5 py-2 text-xs text-destructive">
                {actionError}
              </div>
            )}

            {chatsLoading ? (
              <div
                className="space-y-1.5 px-1 py-1"
                aria-busy="true"
                aria-label="Loading conversations"
              >
                {[88, 72, 94, 65, 82, 58].map((width, index) => (
                  <div
                    key={index}
                    className="flex h-9 items-center rounded-lg px-2"
                  >
                    <Skeleton
                      className="h-3.5 rounded"
                      style={{ width: `${width}%` }}
                    />
                  </div>
                ))}
              </div>
            ) : chatsError ? (
              <div className="px-2 py-3">
                <p className="text-xs text-destructive">{chatsError}</p>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="mt-2 h-7 text-xs"
                  onClick={() => void chatState.loadChats()}
                >
                  Retry
                </Button>
              </div>
            ) : chats.length === 0 ? (
              <p className="px-2 py-3 text-sm text-muted-foreground">
                No conversations yet.
              </p>
            ) : (
              <div className="space-y-1">
                {chats.map((chat) => {
                  const isActive = chat.id === currentChatId;
                  const isEditing = chat.id === editingChatId;
                  const isSaving = chat.id === savingChatId;
                  const isDeleting = chat.id === deletingChatId;

                  if (isEditing) {
                    return (
                      <div
                        key={chat.id}
                        className="space-y-2 rounded-lg border bg-background p-2"
                      >
                        <input
                          autoFocus
                          disabled={isSaving}
                          value={editingTitle}
                          onChange={(event) =>
                            setEditingTitle(event.target.value)
                          }
                          onKeyDown={(event) => {
                            if (event.key === "Enter") {
                              void handleEditSave();
                            }

                            if (event.key === "Escape") {
                              handleEditCancel();
                            }
                          }}
                          className="w-full rounded-md border bg-background px-2 py-1.5 text-sm outline-none focus:ring-2"
                        />

                        <div className="flex justify-end gap-2">
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            disabled={isSaving}
                            onClick={handleEditCancel}
                          >
                            Cancel
                          </Button>

                          <Button
                            type="button"
                            size="sm"
                            disabled={isSaving || !editingTitle.trim()}
                            onClick={() => void handleEditSave()}
                          >
                            {isSaving && (
                              <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                            )}
                            Save
                          </Button>
                        </div>
                      </div>
                    );
                  }

                  return (
                    <div
                      key={chat.id}
                      className={`group relative flex items-center rounded-lg transition-colors ${
                        isActive ? "bg-muted" : "hover:bg-muted/50"
                      } ${isDeleting ? "opacity-60" : ""}`}
                    >
                      <button
                        type="button"
                        disabled={isDeleting}
                        onClick={() => void handleChatSelect(chat.id)}
                        className="flex min-w-0 flex-1 items-center gap-2 truncate px-3 py-2 text-left text-sm"
                      >
                        <span className="min-w-0 truncate">{chat.title}</span>
                      </button>

                      <DropdownMenu>
                        <DropdownMenuTrigger
                          render={
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon"
                              disabled={isDeleting}
                              aria-label={`Options for ${chat.title}`}
                              className="mr-1 h-8 w-8 shrink-0 md:opacity-70 md:group-hover:opacity-100 md:focus-visible:opacity-100"
                            >
                              {isDeleting ? (
                                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                              ) : (
                                <Ellipsis className="h-4 w-4" />
                              )}
                            </Button>
                          }
                        />

                        <DropdownMenuContent
                          align="end"
                          sideOffset={4}
                          className="w-40"
                        >
                          <DropdownMenuItem
                            onClick={() =>
                              handleEditStart(chat.id, chat.title)
                            }
                            className="cursor-pointer gap-2"
                          >
                            <Pencil className="h-4 w-4" />
                            Edit title
                          </DropdownMenuItem>

                          <DropdownMenuSeparator />

                          <DropdownMenuItem
                            onClick={() => void handleDeleteChat(chat.id)}
                            className="cursor-pointer gap-2 text-destructive focus:text-destructive"
                          >
                            <Trash2 className="h-4 w-4" />
                            Delete chat
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        ) : (
          <div className="flex-1" />
        )}

        {/* Bottom Controls */}
        <div className="shrink-0 border-t p-3">
          <div className="flex items-center gap-1">
            <DropdownMenu>
              <DropdownMenuTrigger
                render={
                  <Button
                    type="button"
                    variant="ghost"
                    aria-label={isCompact ? "Settings" : undefined}
                    className={`flex-1 gap-2 ${
                      isCompact ? "justify-center px-0" : "justify-start"
                    }`}
                  >
                    <Settings className="h-4 w-4 shrink-0" />
                    {!isCompact && "Settings"}
                  </Button>
                }
              />

              <DropdownMenuContent
                side={isCompact ? "right" : "top"}
                align={isCompact ? "end" : "start"}
                sideOffset={8}
                className="w-[min(16rem,calc(100vw-2rem))] p-2"
              >
                <div className="flex items-center gap-3 px-2 py-2">
                  <UserCircle className="h-5 w-5 shrink-0 text-muted-foreground" />

                  <div className="min-w-0">
                    <p className="text-xs text-muted-foreground">Signed in as</p>
                    <p className="truncate text-sm font-medium">
                      {email ?? "User"}
                    </p>
                  </div>
                </div>

                <DropdownMenuSeparator />

                <DropdownMenuItem
                  onClick={() => void handleSignOut()}
                  className="cursor-pointer gap-2 text-destructive focus:text-destructive"
                >
                  <LogOut className="h-4 w-4" />
                  Logout
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>

            {!isCompact && <ThemeToggle />}
          </div>
        </div>
      </aside>
    </>
  );
}
