"use client";

import { useCallback, useEffect, useState } from "react";
import { ChevronDown, Pencil, Wrench } from "lucide-react";

import { Button } from "@/src/components/ui/button";
import { MonogramAvatar } from "@/src/components/ui/monogram-avatar";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/src/components/ui/popover";
import { Skeleton } from "@/src/components/ui/skeleton";
import { cn } from "@/src/lib/utils";

import type { ToolIntegration } from "@/src/lib/types/tool";
import { getToolIntegrations } from "@/src/lib/api/tools";

import { ToolConnectionDialog } from "./ToolConnectionDialog";

function StatusPill({ status }: { status: ToolIntegration["status"] }) {
  if (status === "connected") {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-1.5 py-0.5 text-[10px] font-medium leading-none text-emerald-600 dark:text-emerald-400">
        <span
          className="h-1.5 w-1.5 rounded-full bg-emerald-500"
          aria-hidden="true"
        />
        Connected
      </span>
    );
  }

  if (status === "error") {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-destructive/10 px-1.5 py-0.5 text-[10px] font-medium leading-none text-destructive">
        <span
          className="h-1.5 w-1.5 rounded-full bg-destructive"
          aria-hidden="true"
        />
        Error
      </span>
    );
  }

  return null;
}

export function ToolsSelector() {
  const [open, setOpen] = useState(false);
  const [tools, setTools] = useState<ToolIntegration[]>([]);
  const [selectedTool, setSelectedTool] = useState<ToolIntegration | null>(
    null,
  );

  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [dialogMode, setDialogMode] = useState<"connect" | "edit">("connect");

  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const loadTools = useCallback(async () => {
    try {
      setIsLoading(true);
      setLoadError(null);

      const integrations = await getToolIntegrations();
      setTools(integrations);
    } catch (error) {
      console.error("Failed to load tool integrations:", error);
      setLoadError("Could not load integrations.");
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;

    const fetchInitialTools = async () => {
      try {
        const integrations = await getToolIntegrations();
        if (!cancelled) {
          setTools(integrations);
          setLoadError(null);
        }
      } catch (error) {
        console.error("Failed to load tool integrations:", error);
        if (!cancelled) {
          setLoadError("Could not load integrations.");
        }
      } finally {
        if (!cancelled) {
          setIsLoading(false);
        }
      }
    };

    void fetchInitialTools();

    return () => {
      cancelled = true;
    };
  }, []);

  const connectedCount = tools.filter(
    (tool) => tool.status === "connected",
  ).length;

  const handleConnect = (tool: ToolIntegration) => {
    if (tool.status !== "available" && tool.status !== "error") {
      return;
    }

    setOpen(false);
    setDialogMode("connect");
    setSelectedTool(tool);
    setIsDialogOpen(true);
  };

  const handleEdit = (tool: ToolIntegration) => {
    setOpen(false);
    setDialogMode("edit");
    setSelectedTool(tool);
    setIsDialogOpen(true);
  };

  const handleConnected = async () => {
    await loadTools();
  };

  const handleDialogChange = (nextOpen: boolean) => {
    setIsDialogOpen(nextOpen);

    if (!nextOpen) {
      setSelectedTool(null);
    }
  };

  return (
    <>
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger
          render={
            <Button
              type="button"
              variant="ghost"
              aria-label={`Tools (${connectedCount} connected)`}
              className="h-8 shrink-0 gap-1.5 rounded-lg border border-border/60 bg-muted/30 px-2.5 text-xs font-medium text-foreground/90 hover:bg-muted sm:border-0 sm:bg-transparent"
            >
              <Wrench className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />

              <span>Tools</span>

              <span
                className={cn(
                  "inline-flex h-4 min-w-4 items-center justify-center rounded-full px-1.5 text-[10px] font-semibold tabular-nums",
                  connectedCount > 0
                    ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400"
                    : "bg-muted text-muted-foreground",
                )}
              >
                {connectedCount}
              </span>

              <ChevronDown className="h-3 w-3 shrink-0 text-muted-foreground" />
            </Button>
          }
        />

        <PopoverContent
          side="top"
          align="start"
          sideOffset={8}
          collisionPadding={12}
          className="flex max-h-[min(70dvh,28rem)] w-[min(23rem,calc(100vw-1.5rem))] flex-col overflow-hidden rounded-xl bg-popover p-0 text-popover-foreground shadow-lg ring-1 ring-foreground/10"
        >
          <div className="flex shrink-0 items-center justify-between gap-2 border-b border-border/60 bg-popover px-3.5 py-2.5">
            <span className="text-xs font-semibold text-foreground">
              Integrations
            </span>

            <span className="text-[11px] text-muted-foreground tabular-nums">
              {connectedCount} connected
            </span>
          </div>

          <div className="flex-1 space-y-0.5 overflow-y-auto p-1.5">
            {isLoading ? (
              <div
                className="space-y-1 p-1"
                aria-busy="true"
                aria-label="Loading integrations"
              >
                {[0, 1, 2].map((index) => (
                  <div
                    key={index}
                    className="flex items-center gap-3 rounded-lg px-2 py-2.5"
                  >
                    <Skeleton className="h-8 w-8 shrink-0 rounded-lg" />
                    <div className="flex-1 space-y-1.5">
                      <Skeleton className="h-3.5 w-24" />
                      <Skeleton className="h-2.5 w-40" />
                    </div>
                    <Skeleton className="h-6 w-16 shrink-0 rounded-md" />
                  </div>
                ))}
              </div>
            ) : loadError ? (
              <div className="px-3 py-6 text-center">
                <p className="text-xs text-destructive">{loadError}</p>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="mt-2.5 h-7 text-xs"
                  onClick={() => void loadTools()}
                >
                  Retry
                </Button>
              </div>
            ) : tools.length === 0 ? (
              <div className="px-3 py-6 text-center text-sm text-muted-foreground">
                No integrations available.
              </div>
            ) : (
              tools.map((tool) => {
                const isConnected = tool.status === "connected";
                const isError = tool.status === "error";
                const isUnavailable = tool.status === "not_available";

                return (
                  <div
                    key={tool.providerId}
                    className={cn(
                      "flex items-start gap-3 rounded-lg px-2.5 py-2.5 transition-colors",
                      isUnavailable
                        ? "opacity-60"
                        : "hover:bg-muted/50",
                    )}
                  >
                    <MonogramAvatar
                      id={tool.providerId}
                      name={tool.name}
                      size="sm"
                      className="mt-0.5"
                    />

                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-sm leading-tight font-medium text-foreground">
                          {tool.name}
                        </span>

                        {tool.sourceType === "mcp" && (
                          <span className="inline-flex items-center rounded border border-border/70 bg-muted/60 px-1 py-0.5 text-[9px] leading-none font-semibold tracking-wide text-muted-foreground uppercase">
                            MCP
                          </span>
                        )}

                        <StatusPill status={tool.status} />
                      </div>

                      <p className="line-clamp-2 text-xs leading-4 text-muted-foreground">
                        {tool.description}
                      </p>
                    </div>

                    <div className="shrink-0 self-center pl-1">
                      {isConnected ? (
                        <Button
                          type="button"
                          variant="outline"
                          size="xs"
                          onClick={() => handleEdit(tool)}
                          aria-label={`Edit ${tool.name} credentials`}
                        >
                          <Pencil className="h-3 w-3" />
                          Edit
                        </Button>
                      ) : isError ? (
                        <Button
                          type="button"
                          variant="destructive"
                          size="xs"
                          onClick={() => handleConnect(tool)}
                          aria-label={`Reconnect ${tool.name}`}
                        >
                          Reconnect
                        </Button>
                      ) : isUnavailable ? (
                        <span className="text-[11px] font-medium text-muted-foreground">
                          Unavailable
                        </span>
                      ) : (
                        <Button
                          type="button"
                          variant="secondary"
                          size="xs"
                          onClick={() => handleConnect(tool)}
                          aria-label={`Connect ${tool.name}`}
                        >
                          Connect
                        </Button>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {!isLoading && !loadError && tools.length > 0 && (
            <div className="shrink-0 border-t border-border/60 bg-muted/25 px-3.5 py-2 text-[11px] leading-4 text-muted-foreground">
              Connected integrations are automatically available to CloudOps AI.
              You don&apos;t need to select individual tools.
            </div>
          )}
        </PopoverContent>
      </Popover>

      <ToolConnectionDialog
        tool={selectedTool}
        mode={dialogMode}
        open={isDialogOpen}
        onOpenChange={handleDialogChange}
        onConnected={handleConnected}
      />
    </>
  );
}
