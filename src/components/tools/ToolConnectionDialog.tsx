"use client";

import { useEffect, useState } from "react";
import {
  KeyRound,
  Link,
  Loader2,
  Trash2,
} from "lucide-react";

import { Button } from "@/src/components/ui/button";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/src/components/ui/dialog";

import { Input } from "@/src/components/ui/input";
import { Label } from "@/src/components/ui/label";

import type {
  ToolIntegration,
} from "@/src/lib/types/tool";

import {
  connectTool,
  deleteCustomIntegration,
  disconnectTool,
  startCustomOAuth,
  testCustomMCPConnection,
  updateTool,
} from "@/src/lib/api/tools";

interface ToolConnectionDialogProps {
  tool: ToolIntegration | null;
  mode?: "connect" | "edit";
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onConnected?: () => void | Promise<void>;
}

export function ToolConnectionDialog({
  tool,
  mode = "connect",
  open,
  onOpenChange,
  onConnected,
}: ToolConnectionDialogProps) {
  const [values, setValues] =
    useState<Record<string, string>>({});

  const [isConnecting, setIsConnecting] =
    useState(false);
  const [isDisconnecting, setIsDisconnecting] =
    useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [isTesting, setIsTesting] = useState(false);
  const [isOAuthStarting, setIsOAuthStarting] = useState(false);
  const [testResult, setTestResult] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const isBusy = isConnecting || isDisconnecting || isDeleting || isTesting || isOAuthStarting;

  const [error, setError] =
    useState<string | null>(null);

  useEffect(() => {
    if (!open) {
      setValues({});
      setIsConnecting(false);
      setIsDisconnecting(false);
      setIsDeleting(false);
      setIsTesting(false);
      setIsOAuthStarting(false);
      setTestResult(null);
      setConfirmDelete(false);
      setError(null);
    }
  }, [open]);

  if (!tool) {
    return null;
  }

  const fields =
    tool.connectionSchema?.fields ?? [];

  const updateField = (
    key: string,
    value: string,
  ) => {
    setValues((current) => ({
      ...current,
      [key]: value,
    }));

    setError(null);
    setTestResult(null);
  };

  const handleSubmit = async () => {
    const enteredCredentials = Object.fromEntries(
      Object.entries(values).filter(([, v]) => typeof v === "string" && v.trim().length > 0),
    );
    const hasEnteredCredentials = Object.keys(enteredCredentials).length > 0;
    const canUseSavedCredentials = !!tool.isCustom && !!tool.connection && !hasEnteredCredentials;

    const missingRequiredField = canUseSavedCredentials
      ? undefined
      : fields.find((field) => field.required && !values[field.key]?.trim());

    if (missingRequiredField) {
      setError(
        `${missingRequiredField.label} is required.`,
      );
      return;
    }

    try {
      setIsConnecting(true);
      setError(null);

      const payload = hasEnteredCredentials ? values : {};
      if (mode === "edit") {
        await updateTool(tool.providerId, payload);
      } else {
        await connectTool(tool.providerId, payload);
      }

      await onConnected?.();

      onOpenChange(false);
    } catch (error) {
      console.error(
        `Failed to ${mode === "edit" ? "update" : "connect"} ${tool.providerId}:`,
        error,
      );

      setError(
        error instanceof Error
          ? error.message
          : "Failed to connect the integration.",
      );
    } finally {
      setIsConnecting(false);
    }
  };

  const handleDisconnect = async () => {
    try {
      setIsDisconnecting(true);
      setError(null);

      await disconnectTool(tool.providerId);
      await onConnected?.();
      onOpenChange(false);
    } catch (error) {
      console.error(
        `Failed to disconnect ${tool.providerId}:`,
        error,
      );

      setError(
        error instanceof Error
          ? error.message
          : `Failed to disconnect ${tool.name}.`,
      );
    } finally {
      setIsDisconnecting(false);
    }
  };

  const handleTestConnection = async () => {
    if (!tool.isCustom) return;
    try {
      setIsTesting(true);
      setError(null);
      setTestResult(null);
      let authConfig: Record<string, unknown> | undefined = tool.authConfig as Record<string, unknown> | undefined;
      if (typeof authConfig === "string") {
        try { authConfig = JSON.parse(authConfig); } catch { authConfig = undefined; }
      }

      const enteredCredentials = Object.fromEntries(
        Object.entries(values).filter(([, v]) => typeof v === "string" && v.trim().length > 0),
      );

      const result = await testCustomMCPConnection({
        id: tool.id,
        mcpUrl: tool.mcpUrl || "",
        authType: tool.authType || "none",
        authConfig,
        credentials: enteredCredentials,
        useSavedCredentials: Object.keys(enteredCredentials).length === 0,
      });
      const names = result.tools?.slice(0, 5).join(", ");
      setTestResult(
        `Connected. ${result.toolCount} tools discovered${names ? `: ${names}` : ""}.`,
      );
    } catch (error) {
      setError(error instanceof Error ? error.message : "Failed to test connection.");
    } finally {
      setIsTesting(false);
    }
  };

  const handleOAuthConnect = async () => {
    if (!tool.isCustom) return;
    try {
      setIsOAuthStarting(true);
      setError(null);
      const { authorizationUrl } = await startCustomOAuth(tool.id, values.client_secret);
      window.location.href = authorizationUrl;
    } catch (error) {
      setError(error instanceof Error ? error.message : "Failed to start OAuth flow.");
      setIsOAuthStarting(false);
    }
  };

  const handleDeleteConnector = async () => {
    if (!tool.isCustom) return;
    try {
      setIsDeleting(true);
      setError(null);
      await deleteCustomIntegration(tool.id);
      await onConnected?.();
      onOpenChange(false);
    } catch (error) {
      console.error(`Failed to delete ${tool.providerId}:`, error);
      setError(
        error instanceof Error
          ? error.message
          : `Failed to delete ${tool.name}.`,
      );
      setConfirmDelete(false);
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
    >
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <div className="mb-2 flex h-10 w-10 items-center justify-center rounded-lg border bg-muted">
            <Link className="h-5 w-5" />
          </div>

          <DialogTitle>
            {mode === "edit"
              ? `Update ${tool.name} credentials`
              : `Connect ${tool.name}`}
          </DialogTitle>

          <DialogDescription>
            {mode === "edit"
              ? `Enter replacement credentials for ${tool.name}. Existing secrets are never shown; all required fields must be entered again.`
              : `Configure ${tool.name} so CloudOps AI can use its available tools when investigating your infrastructure.`}
            {tool.isCustom && tool.mcpUrl ? (
              <span className="mt-2 block break-all text-xs text-muted-foreground">
                MCP URL: {tool.mcpUrl}
              </span>
            ) : null}
            {tool.isCustom ? (
              <span className="mt-1 block text-xs text-muted-foreground">
                Last test: {tool.lastTestStatus && tool.lastTestStatus !== "untested"
                  ? `${tool.lastTestStatus}${typeof tool.lastTestToolCount === "number" ? ` (${tool.lastTestToolCount} tools)` : ""}`
                  : "not tested"}
              </span>
            ) : null}
            {tool.isCustom && tool.connection ? (
              <span className="mt-1 block text-xs text-muted-foreground">
                Test uses saved credentials when you leave fields empty.
              </span>
            ) : null}
            {tool.isCustom && tool.authType === "oauth" && (tool.connection?.metadata as any)?.oauthReconnectRequired ? (
              <span className="mt-2 block rounded-md border border-amber-500/30 bg-amber-500/10 px-2 py-1 text-xs text-amber-700 dark:text-amber-400">
                OAuth token refresh failed. Reconnect OAuth to continue using this connector.
              </span>
            ) : null}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-2">
          {fields.map((field) => (
            <div
              key={field.key}
              className="space-y-2"
            >
              <Label htmlFor={`${tool.providerId}-${field.key}`}>
                {field.label}
              </Label>

              <Input
                id={`${tool.providerId}-${field.key}`}
                type={
                  field.type === "password" ||
                  field.secret
                    ? "password"
                    : "text"
                }
                placeholder={`Enter ${field.label.toLowerCase()}`}
                value={values[field.key] ?? ""}
                onChange={(event) =>
                  updateField(
                    field.key,
                    event.target.value,
                  )
                }
                disabled={isBusy}
                autoComplete="off"
              />
            </div>
          ))}

          {fields.length === 0 && (
            <div className="rounded-lg border bg-muted/40 p-3 text-sm text-muted-foreground">
              This integration does not require any
              connection credentials.
            </div>
          )}

          {testResult && (
            <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/5 p-3 text-sm text-emerald-700 dark:text-emerald-400">
              {testResult}
            </div>
          )}

          {error && (
            <div className="rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive">
              {error}
            </div>
          )}

          <div className="flex items-start gap-2 rounded-lg border bg-muted/30 p-3 text-xs leading-5 text-muted-foreground">
            <KeyRound className="mt-0.5 h-3.5 w-3.5 shrink-0" />

            <span>
              Credentials are sent directly to the
              CloudOps backend for secure storage. They
              are not persisted by this frontend.
            </span>
          </div>

          {mode === "edit" && (
            <div className="space-y-3 border-t pt-4">
              <div>
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={() => void handleDisconnect()}
                  className="flex items-center gap-2 text-sm font-medium text-destructive transition-colors hover:text-destructive/80 disabled:pointer-events-none disabled:opacity-50"
                >
                  {isDisconnecting ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Trash2 className="h-4 w-4" />
                  )}
                  {isDisconnecting
                    ? `Disconnecting ${tool.name}...`
                    : `Disconnect ${tool.name}`}
                </button>
                <p className="mt-1 pl-6 text-xs text-muted-foreground">
                  Disconnecting will disable this integration until it is connected again.
                </p>
              </div>

              {tool.isCustom && (
                <div className="space-y-3">
                  {!confirmDelete ? (
                    <div>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => {
                          setError(null);
                          setTestResult(null);
                          setConfirmDelete(true);
                        }}
                        className="flex items-center gap-2 text-sm font-medium text-destructive transition-colors hover:text-destructive/80 disabled:pointer-events-none disabled:opacity-50"
                      >
                        <Trash2 className="h-4 w-4" />
                        Delete connector
                      </button>
                      <p className="mt-1 pl-6 text-xs text-muted-foreground">
                        Deletes this custom connector definition and its saved credentials.
                      </p>
                    </div>
                  ) : (
                    <div className="rounded-lg border border-destructive/40 bg-destructive/10 p-3">
                      <p className="text-sm font-medium text-destructive">
                        Delete &quot;{tool.name}&quot;?
                      </p>
                      <p className="mt-1 text-xs text-destructive/90">
                        This will remove the connector and its saved credentials. This action cannot be undone.
                      </p>
                      <div className="mt-3 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          disabled={isDeleting}
                          onClick={() => setConfirmDelete(false)}
                          className="w-full sm:w-auto"
                        >
                          Cancel
                        </Button>
                        <Button
                          type="button"
                          variant="destructive"
                          size="sm"
                          disabled={isDeleting}
                          onClick={() => void handleDeleteConnector()}
                          className="w-full sm:w-auto"
                        >
                          {isDeleting ? (
                            <>
                              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                              Deleting...
                            </>
                          ) : (
                            "Delete connector"
                          )}
                        </Button>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>

        <DialogFooter className="flex-col gap-2 sm:flex-row sm:justify-between">
          <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row">
            {tool.isCustom && (
              <Button
                type="button"
                variant="outline"
                onClick={() => void handleTestConnection()}
                disabled={isBusy}
                className="w-full sm:w-auto"
              >
                {isTesting ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Testing...
                  </>
                ) : (
                  "Test connection"
                )}
              </Button>
            )}
            {tool.isCustom && tool.authType === "oauth" && (
              <Button
                type="button"
                variant="secondary"
                onClick={() => void handleOAuthConnect()}
                disabled={isBusy}
                className="w-full sm:w-auto"
              >
                {isOAuthStarting ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Redirecting...
                  </>
                ) : (
                  (tool.connection?.metadata as any)?.oauthReconnectRequired ? "Reconnect OAuth" : "Connect with OAuth"
                )}
              </Button>
            )}
          </div>
          <div className="flex w-full flex-col-reverse gap-2 sm:w-auto sm:flex-row">
          <Button
            variant="ghost"
            onClick={() => onOpenChange(false)}
            disabled={isBusy}
            className="w-full sm:w-auto"
          >
            Cancel
          </Button>

          <Button
            onClick={() => void handleSubmit()}
            disabled={isBusy}
            className="w-full sm:w-auto"
          >
            {isConnecting ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                {mode === "edit" ? "Updating..." : "Connecting..."}
              </>
            ) : (
              mode === "edit" ? "Update credentials" : "Connect"
            )}
          </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}