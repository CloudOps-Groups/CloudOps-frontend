"use client";

import { useEffect, useState } from "react";
import {
  Check,
  ChevronDown,
  CircleAlert,
  CircleDot,
  Loader2,
  Pencil,
  Plug,
  Plus,
  Wrench,
} from "lucide-react";

import { Button } from "@/src/components/ui/button";

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/src/components/ui/dropdown-menu";

import type { ToolIntegration } from "@/src/lib/types/tool";

import { getToolIntegrations } from "@/src/lib/api/tools";

import { ToolConnectionDialog } from "./ToolConnectionDialog";
import { CustomConnectorDialog } from "./CustomConnectorDialog";

function StatusIndicator({
  status,
}: {
  status: ToolIntegration["status"];
}) {
  switch (status) {
    case "connected":
      return (
        <span className="flex items-center gap-1.5 text-xs text-emerald-600 dark:text-emerald-400">
          <Check className="h-3 w-3" />
          Connected
        </span>
      );

    case "error":
      return (
        <span className="flex items-center gap-1.5 text-xs text-destructive">
          <CircleAlert className="h-3 w-3" />
          Error
        </span>
      );

    case "not_available":
      return (
        <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
          <CircleAlert className="h-3 w-3" />
          Not available
        </span>
      );

    case "available":
    default:
      return (
        <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
          <CircleDot className="h-3 w-3" />
          Connect
        </span>
      );
  }
}

export function ToolsSelector() {
  const [tools, setTools] = useState<ToolIntegration[]>([]);
  const [selectedTool, setSelectedTool] =
    useState<ToolIntegration | null>(null);

  const [isDialogOpen, setIsDialogOpen] =
    useState(false);
  const [dialogMode, setDialogMode] =
    useState<"connect" | "edit">("connect");
  const [isAddDialogOpen, setIsAddDialogOpen] =
    useState(false);
  const [editIntegration, setEditIntegration] =
    useState<ToolIntegration | null>(null);

  const [isLoading, setIsLoading] = useState(true);
  const [noticeMessage, setNoticeMessage] = useState<string | null>(null);

  const loadTools = async () => {
    try {
      setIsLoading(true);

      const integrations =
        await getToolIntegrations();

      setTools(integrations);
    } catch (error) {
      console.error(
        "Failed to load tool integrations:",
        error,
      );
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    void loadTools();
  }, []);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    const oauth = params.get("oauth");
    const provider = params.get("provider");
    if (!oauth) return;
    if (oauth === "success") {
      setNoticeMessage(provider ? `OAuth connected (${provider}).` : "OAuth connected successfully.");
      void loadTools();
    } else if (oauth === "error") {
      setNoticeMessage("OAuth connection failed. Please try again.");
    }
    params.delete("oauth");
    params.delete("provider");
    const next = `${window.location.pathname}${params.toString() ? `?${params.toString()}` : ""}${window.location.hash}`;
    window.history.replaceState({}, "", next);
  }, []);

  const connectedCount = tools.filter(
    (tool) => tool.status === "connected",
  ).length;

  const handleConnect = (
    tool: ToolIntegration,
  ) => {
    if (
      tool.status !== "available" &&
      tool.status !== "error"
    ) {
      return;
    }

    setDialogMode("connect");
    setSelectedTool(tool);
    setIsDialogOpen(true);
  };

  const handleEdit = (tool: ToolIntegration) => {
    if (tool.isCustom) {
      setEditIntegration(tool);
      return;
    }
    setDialogMode("edit");
    setSelectedTool(tool);
    setIsDialogOpen(true);
  };

  const handleConnected = async () => {
    await loadTools();
  };

  const handleDialogChange = (
    open: boolean,
  ) => {
    setIsDialogOpen(open);

    if (!open) {
      setSelectedTool(null);
    }
  };

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger
          render={
            <Button
              variant="ghost"
              className="h-8 gap-1.5 rounded-lg px-2 text-xs font-medium"
            >
              <Wrench className="h-3.5 w-3.5" />

              <span>Tools</span>

              <span className="text-muted-foreground">
                {connectedCount}
              </span>

              <ChevronDown className="h-3 w-3 text-muted-foreground" />
            </Button>
          }
        />

        <DropdownMenuContent
          align="end"
          side="top"
          className="w-80"
        >
          <DropdownMenuLabel>
            <div className="flex items-center justify-between gap-2">
              <div>
                <span>Integrations</span>
                <span className="ml-2 text-xs font-normal text-muted-foreground">
                  {connectedCount} connected
                </span>
              </div>
              <button
                type="button"
                className="inline-flex h-7 items-center rounded-md px-2 text-xs text-muted-foreground hover:bg-muted hover:text-foreground"
                onClick={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  setIsAddDialogOpen(true);
                }}
              >
                <Plus className="mr-1 h-3.5 w-3.5" />
                Custom
              </button>
            </div>
          </DropdownMenuLabel>

          {noticeMessage && (
            <div className="mx-1 my-1 rounded-md border border-emerald-500/30 bg-emerald-500/5 px-3 py-2 text-xs text-emerald-700 dark:text-emerald-400">
              {noticeMessage}
            </div>
          )}

          <DropdownMenuSeparator />

          {isLoading ? (
            <div className="flex items-center justify-center gap-2 px-3 py-6 text-sm text-muted-foreground">
              <Loader2 className="h-4 w-4 animate-spin" />
              Loading integrations...
            </div>
          ) : tools.length === 0 ? (
            <div className="px-3 py-6 text-center text-sm text-muted-foreground">
              No integrations available.
            </div>
          ) : (
            tools.map((tool) => {
              const isConnected =
                tool.status === "connected";

              const isUnavailable =
                tool.status === "not_available";

              return (
                <DropdownMenuItem
                  key={tool.providerId}
                  disabled={isUnavailable}
                  onClick={() =>
                    isConnected
                      ? handleEdit(tool)
                      : handleConnect(tool)
                  }
                  className={[
                    "cursor-pointer p-3",
                    isUnavailable
                      ? "cursor-not-allowed"
                      : "",
                  ].join(" ")}
                >
                  <div className="flex w-full items-center gap-3">
                    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md border bg-muted/40">
                      <Plug className="h-4 w-4" />
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span className="font-medium">
                          {tool.name}
                        </span>
                        {tool.isCustom && (
                          <span className="rounded bg-muted px-1.5 py-0.5 text-[10px] text-muted-foreground">
                            Custom
                          </span>
                        )}

                        {isConnected ? (
                          <>
                            <Check className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                            <Pencil
                              aria-hidden="true"
                              className="h-3 w-3 text-muted-foreground"
                            />
                          </>
                        ) : null}
                      </div>

                      <div className="truncate text-xs text-muted-foreground">
                        {tool.description || (tool.isCustom ? tool.mcpUrl : "")}
                      </div>
                    </div>

                    {tool.isCustom && (
                      <button
                        type="button"
                        className="rounded px-2 py-1 text-xs text-muted-foreground hover:bg-muted hover:text-foreground"
                        onClick={(e) => {
                          e.preventDefault();
                          e.stopPropagation();
                          setEditIntegration(tool);
                        }}
                      >
                        Edit
                      </button>
                    )}

                    {!isConnected && (
                      <StatusIndicator status={tool.status} />
                    )}
                  </div>
                </DropdownMenuItem>
              );
            })
          )}

          {connectedCount > 0 && (
            <>
              <DropdownMenuSeparator />

              <div className="px-3 py-2 text-[11px] leading-4 text-muted-foreground">
                Connected integrations are automatically
                available to CloudOps AI. You don't need
                to select individual tools.
              </div>
            </>
          )}
        </DropdownMenuContent>
      </DropdownMenu>

      <ToolConnectionDialog
        tool={selectedTool}
        mode={dialogMode}
        open={isDialogOpen}
        onOpenChange={handleDialogChange}
        onConnected={handleConnected}
      />

      <CustomConnectorDialog
        open={isAddDialogOpen}
        onOpenChange={setIsAddDialogOpen}
        onCreated={loadTools}
      />

      <CustomConnectorDialog
        open={!!editIntegration}
        onOpenChange={(open) => { if (!open) setEditIntegration(null); }}
        integration={editIntegration}
        onCreated={loadTools}
        onEditCredentials={(tool) => {
          setEditIntegration(null);
          setDialogMode("edit");
          setSelectedTool(tool);
          setIsDialogOpen(true);
        }}
      />
    </>
  );
}