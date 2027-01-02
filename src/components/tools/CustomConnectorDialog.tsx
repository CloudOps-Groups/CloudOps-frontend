"use client";

import { useEffect, useState } from "react";
import { Link2, Loader2 } from "lucide-react";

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

import { createCustomIntegration } from "@/src/lib/api/tools";
import type { CustomAuthType } from "@/src/lib/types/tool";

interface CustomConnectorDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCreated?: () => void | Promise<void>;
}

type FormState = {
  name: string;
  description: string;
  mcpUrl: string;
  authType: CustomAuthType;
  headerName: string;
  valuePrefix: string;
};

type AuthField = {
  key: keyof FormState;
  label: string;
  placeholder: string;
  helpText?: string;
};

type AuthOption = {
  value: CustomAuthType;
  label: string;
  fields: AuthField[];
};

const AUTH_OPTIONS: AuthOption[] = [
  { value: "bearer", label: "Bearer token", fields: [] },
  { value: "basic", label: "Basic auth (username + password/token)", fields: [] },
  {
    value: "custom_header",
    label: "Custom header",
    fields: [
      {
        key: "headerName",
        label: "Header name",
        placeholder: "Authorization",
      },
      {
        key: "valuePrefix",
        label: "Value prefix (optional)",
        placeholder: "Sentry-Bearer ",
        helpText: "For Sentry, use header Authorization and prefix `Sentry-Bearer `.",
      },
    ],
  },
  { value: "none", label: "No auth", fields: [] },
];

const DEFAULT_FORM: FormState = {
  name: "",
  description: "",
  mcpUrl: "",
  authType: "bearer",
  headerName: "Authorization",
  valuePrefix: "",
};

export function CustomConnectorDialog({
  open,
  onOpenChange,
  onCreated,
}: CustomConnectorDialogProps) {
  const [form, setForm] = useState<FormState>(DEFAULT_FORM);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) {
      setForm(DEFAULT_FORM);
      setIsSaving(false);
      setError(null);
    }
  }, [open]);

  const selectedAuth =
    AUTH_OPTIONS.find((option) => option.value === form.authType) ?? AUTH_OPTIONS[0];

  const setField = (key: keyof FormState, value: string) => {
    setForm((current) => ({ ...current, [key]: value }));
    setError(null);
  };

  const handleSubmit = async () => {
    if (!form.name.trim()) return setError("Connector name is required.");
    if (!form.mcpUrl.trim()) return setError("MCP URL is required.");

    try {
      setIsSaving(true);
      setError(null);

      await createCustomIntegration({
        name: form.name.trim(),
        description: form.description.trim() || undefined,
        mcpUrl: form.mcpUrl.trim(),
        authType: form.authType,
        authConfig:
          form.authType === "custom_header"
            ? {
                headerName: form.headerName.trim() || "Authorization",
                valuePrefix: form.valuePrefix,
              }
            : undefined,
      });

      await onCreated?.();
      onOpenChange(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create custom connector.");
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <div className="mb-2 flex h-10 w-10 items-center justify-center rounded-lg border bg-muted">
            <Link2 className="h-5 w-5" />
          </div>
          <DialogTitle>Add custom connector</DialogTitle>
          <DialogDescription>
            Connect any MCP server by providing its URL and authentication type.
            Credentials are stored after you connect.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-2">
          <div className="space-y-2">
            <Label htmlFor="custom-name">Name</Label>
            <Input id="custom-name" value={form.name} onChange={(e) => setField("name", e.target.value)} placeholder="Grafana Prod" disabled={isSaving} />
          </div>

          <div className="space-y-2">
            <Label htmlFor="custom-url">MCP server URL</Label>
            <Input id="custom-url" value={form.mcpUrl} onChange={(e) => setField("mcpUrl", e.target.value)} placeholder="https://mcp.example.com/mcp" disabled={isSaving} />
          </div>

          <div className="space-y-2">
            <Label htmlFor="custom-desc">Description (optional)</Label>
            <Input id="custom-desc" value={form.description} onChange={(e) => setField("description", e.target.value)} placeholder="Production observability MCP" disabled={isSaving} />
          </div>

          <div className="space-y-2">
            <Label htmlFor="custom-auth">Auth type</Label>
            <select
              id="custom-auth"
              value={form.authType}
              onChange={(e) => setField("authType", e.target.value as CustomAuthType)}
              disabled={isSaving}
              className="h-9 w-full rounded-md border bg-background px-3 text-sm"
            >
              {AUTH_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </div>

          {selectedAuth.fields.map((field) => (
            <div key={field.key} className="space-y-2">
              <Label htmlFor={`custom-${field.key}`}>{field.label}</Label>
              <Input
                id={`custom-${field.key}`}
                value={form[field.key]}
                onChange={(e) => setField(field.key, e.target.value)}
                placeholder={field.placeholder}
                disabled={isSaving}
              />
              {field.helpText && <p className="text-xs text-muted-foreground">{field.helpText}</p>}
            </div>
          ))}

          {error && (
            <div className="rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive">
              {error}
            </div>
          )}
        </div>

        <DialogFooter>
          <Button variant="ghost" onClick={() => onOpenChange(false)} disabled={isSaving}>
            Cancel
          </Button>
          <Button onClick={() => void handleSubmit()} disabled={isSaving}>
            {isSaving ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Creating...
              </>
            ) : (
              "Create connector"
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
