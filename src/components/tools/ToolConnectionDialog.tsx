"use client";

import { useState } from "react";
import { Eye, EyeOff, Loader2, ShieldCheck, Trash2 } from "lucide-react";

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
import { MonogramAvatar } from "@/src/components/ui/monogram-avatar";

import type {
  ToolConnectionField,
  ToolIntegration,
} from "@/src/lib/types/tool";

import {
  connectTool,
  disconnectTool,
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
  const [values, setValues] = useState<Record<string, string>>({});
  const [visibleFields, setVisibleFields] = useState<Record<string, boolean>>(
    {},
  );
  const [confirmingDisconnect, setConfirmingDisconnect] = useState(false);

  const [isConnecting, setIsConnecting] = useState(false);
  const [isDisconnecting, setIsDisconnecting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isBusy = isConnecting || isDisconnecting;

  const resetState = () => {
    setValues({});
    setVisibleFields({});
    setConfirmingDisconnect(false);
    setIsConnecting(false);
    setIsDisconnecting(false);
    setError(null);
  };

  if (!tool) {
    return null;
  }

  const fields = tool.connectionSchema?.fields ?? [];
  const requiredFields = fields.filter((field) => field.required);
  const optionalFields = fields.filter((field) => !field.required);

  const updateField = (key: string, value: string) => {
    setValues((current) => ({
      ...current,
      [key]: value,
    }));

    setError(null);
  };

  const toggleFieldVisibility = (key: string) => {
    setVisibleFields((current) => ({
      ...current,
      [key]: !current[key],
    }));
  };

  const handleSubmit = async () => {
    if (isBusy) {
      return;
    }

    const missingRequiredField = fields.find(
      (field) => field.required && !values[field.key]?.trim(),
    );

    if (missingRequiredField) {
      setError(`${missingRequiredField.label} is required.`);
      return;
    }

    try {
      setIsConnecting(true);
      setError(null);

      if (mode === "edit") {
        await updateTool(tool.providerId, values);
      } else {
        await connectTool(tool.providerId, values);
      }

      await onConnected?.();
      resetState();
      onOpenChange(false);
    } catch (err) {
      console.error(
        `Failed to ${mode === "edit" ? "update" : "connect"} ${tool.providerId}:`,
        err,
      );

      setError(
        err instanceof Error
          ? err.message
          : "Failed to connect the integration.",
      );
    } finally {
      setIsConnecting(false);
    }
  };

  const handleDisconnect = async () => {
    if (isBusy) {
      return;
    }

    try {
      setIsDisconnecting(true);
      setError(null);

      await disconnectTool(tool.providerId);
      await onConnected?.();
      resetState();
      onOpenChange(false);
    } catch (err) {
      console.error(`Failed to disconnect ${tool.providerId}:`, err);

      setError(
        err instanceof Error
          ? err.message
          : `Failed to disconnect ${tool.name}.`,
      );
    } finally {
      setIsDisconnecting(false);
    }
  };

  const renderField = (field: ToolConnectionField) => {
    const isSecret = field.type === "password" || Boolean(field.secret);
    const isVisible = Boolean(visibleFields[field.key]);
    const fieldValue = values[field.key] ?? "";
    const inputId = `${tool.providerId}-${field.key}`;

    return (
      <div key={field.key} className="space-y-2">
        <Label htmlFor={inputId}>
          <span>
            {field.label}
            {field.required && (
              <span aria-hidden="true" className="ml-0.5 text-destructive">
                *
              </span>
            )}
          </span>
        </Label>

        <div className="relative">
          <Input
            id={inputId}
            type={isSecret && !isVisible ? "password" : "text"}
            placeholder={`Enter ${field.label.toLowerCase()}`}
            value={fieldValue}
            onChange={(event) => updateField(field.key, event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter" && !event.nativeEvent.isComposing) {
                event.preventDefault();
                void handleSubmit();
              }
            }}
            disabled={isBusy}
            required={field.required}
            aria-required={field.required}
            autoComplete="off"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            className={isSecret ? "h-10 pr-10" : "h-10"}
          />

          {isSecret && (
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              disabled={isBusy || !fieldValue}
              onClick={() => toggleFieldVisibility(field.key)}
              className="absolute top-1 right-1"
              aria-label={
                isVisible ? `Hide ${field.label}` : `Show ${field.label}`
              }
            >
              {isVisible ? (
                <EyeOff className="h-4 w-4" />
              ) : (
                <Eye className="h-4 w-4" />
              )}
            </Button>
          )}
        </div>
      </div>
    );
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (!isBusy) {
          if (!nextOpen) {
            resetState();
          }
          onOpenChange(nextOpen);
        }
      }}
    >
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <div className="flex items-start gap-3">
            <MonogramAvatar
              id={tool.providerId}
              name={tool.name}
              size="lg"
            />

            <div className="min-w-0 flex-1 space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <DialogTitle>
                  {mode === "edit"
                    ? `Update ${tool.name}`
                    : `Connect ${tool.name}`}
                </DialogTitle>

                {mode === "edit" && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-1.5 py-0.5 text-[10px] leading-none font-medium text-emerald-600 dark:text-emerald-400">
                    <span
                      className="h-1.5 w-1.5 rounded-full bg-emerald-500"
                      aria-hidden="true"
                    />
                    Connected
                  </span>
                )}
              </div>

              <DialogDescription>
                {mode === "edit"
                  ? `Enter replacement credentials for ${tool.name}. Existing secrets are never shown; all required fields must be entered again.`
                  : `Configure ${tool.name} so CloudOps AI can use its available tools when investigating your infrastructure.`}
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <div className="space-y-4 py-2">
          {requiredFields.length > 0 && (
            <div className="space-y-4">{requiredFields.map(renderField)}</div>
          )}

          {optionalFields.length > 0 && (
            <div
              className={
                requiredFields.length > 0
                  ? "space-y-4 border-t border-border/60 pt-4"
                  : "space-y-4"
              }
            >
              <p className="text-xs font-medium tracking-wider text-muted-foreground uppercase">
                Optional
              </p>

              <div className="space-y-4">
                {optionalFields.map(renderField)}
              </div>
            </div>
          )}

          {fields.length === 0 && (
            <div className="rounded-lg border bg-muted/40 p-3 text-sm text-muted-foreground">
              This integration does not require any connection credentials.
            </div>
          )}

          {error && (
            <div className="rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive">
              {error}
            </div>
          )}

          <div className="flex items-start gap-2.5 rounded-lg border border-border/70 bg-muted/30 px-3 py-2.5 text-xs leading-5 text-muted-foreground">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />

            <span>
              Credentials are encrypted by the CloudOps backend and never stored
              by this frontend.
            </span>
          </div>

          {mode === "edit" && (
            <div className="rounded-lg border border-destructive/25 bg-destructive/5 p-3">
              {!confirmingDisconnect ? (
                <div className="flex items-center justify-between gap-3">
                  <div className="min-w-0 space-y-0.5">
                    <p className="text-xs font-medium text-destructive">
                      Disconnect {tool.name}
                    </p>
                    <p className="text-[11px] leading-4 text-muted-foreground">
                      Disables this integration until it is connected again.
                    </p>
                  </div>

                  <Button
                    type="button"
                    variant="destructive"
                    size="xs"
                    disabled={isBusy}
                    onClick={() => setConfirmingDisconnect(true)}
                  >
                    <Trash2 className="h-3 w-3" />
                    Disconnect
                  </Button>
                </div>
              ) : (
                <div className="space-y-2.5">
                  <p className="text-xs leading-4 text-foreground">
                    Disconnect <span className="font-medium">{tool.name}</span>?
                    CloudOps AI will lose access until you reconnect it.
                  </p>

                  <div className="flex items-center justify-end gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      size="xs"
                      disabled={isBusy}
                      onClick={() => setConfirmingDisconnect(false)}
                    >
                      Cancel
                    </Button>

                    <Button
                      type="button"
                      variant="destructive"
                      size="xs"
                      disabled={isBusy}
                      onClick={() => void handleDisconnect()}
                    >
                      {isDisconnecting && (
                        <Loader2 className="h-3 w-3 animate-spin" />
                      )}
                      {isDisconnecting
                        ? "Disconnecting..."
                        : "Confirm disconnect"}
                    </Button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        <DialogFooter>
          <Button
            type="button"
            variant="ghost"
            onClick={() => {
              if (!isBusy) {
                resetState();
                onOpenChange(false);
              }
            }}
            disabled={isBusy}
          >
            Cancel
          </Button>

          <Button
            type="button"
            onClick={() => void handleSubmit()}
            disabled={isBusy}
          >
            {isConnecting ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                {mode === "edit" ? "Updating..." : "Connecting..."}
              </>
            ) : mode === "edit" ? (
              "Update credentials"
            ) : (
              "Connect"
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
