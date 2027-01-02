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

import {
  connectTool,
  createCustomIntegration,
  deleteCustomIntegration,
  updateCustomIntegration,
} from "@/src/lib/api/tools";
import type { CustomAuthType, ToolIntegration } from "@/src/lib/types/tool";

interface CustomConnectorDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCreated?: () => void | Promise<void>;
  integration?: ToolIntegration | null; // edit mode when provided
  onEditCredentials?: (integration: ToolIntegration) => void;
}

type FormState = {
  name: string;
  description: string;
  mcpUrl: string;
  authType: CustomAuthType;
  headerName: string;
  valuePrefix: string;
  authorizeUrl: string;
  tokenUrl: string;
  scopes: string;
  clientId: string;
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
      { key: "headerName", label: "Header name", placeholder: "Authorization" },
      {
        key: "valuePrefix",
        label: "Value prefix (optional)",
        placeholder: "Sentry-Bearer ",
        helpText: "For Sentry, use header Authorization and prefix `Sentry-Bearer `.",
      },
    ],
  },
  {
    value: "oauth",
    label: "OAuth 2.1 (authorization code + PKCE)",
    fields: [
      { key: "authorizeUrl", label: "Authorize URL", placeholder: "https://provider.example/oauth/authorize" },
      { key: "tokenUrl", label: "Token URL", placeholder: "https://provider.example/oauth/token" },
      { key: "clientId", label: "Client ID", placeholder: "your-client-id" },
      { key: "scopes", label: "Scopes (optional)", placeholder: "openid profile mcp:read" },
    ],
  },
  { value: "none", label: "No auth", fields: [] },
];

function credentialFieldsForAuth(authType: CustomAuthType): Array<{ key: string; label: string; type: "text" | "password"; required?: boolean }> {
  if (authType === "bearer") return [{ key: "access_token", label: "Access token / Bearer token", type: "password", required: true }];
  if (authType === "basic") return [
    { key: "username", label: "Username", type: "text", required: true },
    { key: "password", label: "Password / token", type: "password", required: true },
  ];
  if (authType === "custom_header") return [{ key: "header_value", label: "Header value / token", type: "password", required: true }];
  return [];
}

const PRESETS: Array<{ id: string; label: string; values: Partial<FormState>; note?: string }> = [
  {
    id: "grafana",
    label: "Grafana (MCP, Bearer)",
    values: {
      name: "Grafana",
      description: "Grafana MCP server",
      mcpUrl: "https://<your-grafana>/api/plugins/grafana-llm-app/resources/mcp",
      authType: "bearer",
    },
  },
  {
    id: "sentry-token",
    label: "Sentry (Remote MCP, token header)",
    values: {
      name: "Sentry",
      description: "Sentry MCP server (token/header auth)",
      mcpUrl: "https://mcp.sentry.dev/mcp",
      authType: "custom_header",
      headerName: "Authorization",
      valuePrefix: "Sentry-Bearer ",
    },
  },
  {
    id: "sentry-oauth",
    label: "Sentry (Remote MCP, OAuth)",
    values: {
      name: "Sentry (OAuth)",
      description: "Sentry MCP server with OAuth 2.1",
      mcpUrl: "https://mcp.sentry.dev/mcp",
      authType: "oauth",
      authorizeUrl: "https://mcp.sentry.dev/oauth/authorize",
      tokenUrl: "https://mcp.sentry.dev/oauth/token",
      scopes: "",
      clientId: "",
    },
    note: "Set your OAuth Client ID (and secret on connect if required). Callback URL: https://<backend-domain>/api/tools/custom-integrations/oauth/callback",
  },
  {
    id: "slack-oauth",
    label: "Slack (Remote MCP, OAuth)",
    values: {
      name: "Slack",
      description: "Slack MCP server with OAuth 2.1",
      mcpUrl: "https://mcp.slack.com/mcp",
      authType: "oauth",
      authorizeUrl: "https://slack.com/oauth/v2/authorize",
      tokenUrl: "https://slack.com/api/oauth.v2.access",
      scopes: "",
      clientId: "",
    },
    note: "Configure Slack OAuth app + scopes for your MCP setup. Callback URL: https://<backend-domain>/api/tools/custom-integrations/oauth/callback",
  },
];

const DEFAULT_FORM: FormState = {
  name: "",
  description: "",
  mcpUrl: "",
  authType: "bearer",
  headerName: "Authorization",
  valuePrefix: "",
  authorizeUrl: "",
  tokenUrl: "",
  scopes: "",
  clientId: "",
};

function formFromIntegration(integration?: ToolIntegration | null): FormState {
  if (!integration) return DEFAULT_FORM;
  return {
    name: integration.name || "",
    description: integration.description || "",
    mcpUrl: integration.mcpUrl || "",
    authType: (integration.authType as CustomAuthType) || "bearer",
    headerName: integration.authConfig?.headerName || "Authorization",
    valuePrefix: integration.authConfig?.valuePrefix || "",
    authorizeUrl: integration.authConfig?.authorizeUrl || "",
    tokenUrl: integration.authConfig?.tokenUrl || "",
    scopes: integration.authConfig?.scopes || "",
    clientId: integration.authConfig?.clientId || "",
  };
}

export function CustomConnectorDialog({
  open,
  onOpenChange,
  onCreated,
  integration,
  onEditCredentials,
}: CustomConnectorDialogProps) {
  const isEdit = !!integration;
  const [form, setForm] = useState<FormState>(DEFAULT_FORM);
  const [credentials, setCredentials] = useState<Record<string, string>>({});
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [presetNote, setPresetNote] = useState<string | null>(null);
  const [createdIntegration, setCreatedIntegration] = useState<ToolIntegration | null>(null);

  useEffect(() => {
    if (open) {
      setForm(formFromIntegration(integration));
      setCredentials({});
      setIsSaving(false);
      setError(null);
      setPresetNote(null);
      setCreatedIntegration(null);
    }
  }, [open, integration]);

  const selectedAuth =
    AUTH_OPTIONS.find((option) => option.value === form.authType) ?? AUTH_OPTIONS[0];

  const setField = (key: keyof FormState, value: string) => {
    setForm((current) => ({ ...current, [key]: value }));
    setError(null);
  };

  const setCredentialField = (key: string, value: string) => {
    setCredentials((current) => ({ ...current, [key]: value }));
    setError(null);
  };

  const applyPreset = (presetId: string) => {
    const preset = PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    setForm((current) => ({ ...current, ...preset.values }));
    setCredentials({});
    setPresetNote(preset.note ?? null);
    setError(null);
  };

  const handleSubmit = async () => {
    if (!form.name.trim()) return setError("Connector name is required.");
    if (!form.mcpUrl.trim()) return setError("MCP URL is required.");

    const credFields = credentialFieldsForAuth(form.authType);
    for (const field of credFields) {
      if (field.required && !credentials[field.key]?.trim()) {
        return setError(`${field.label} is required.`);
      }
    }
    if (form.authType === "oauth") {
      // OAuth needs redirect flow after creation; just validate config.
      if (!form.authorizeUrl.trim()) return setError("Authorize URL is required for OAuth.");
      if (!form.tokenUrl.trim()) return setError("Token URL is required for OAuth.");
      if (!form.clientId.trim()) return setError("Client ID is required for OAuth.");
    }

    try {
      setIsSaving(true);
      setError(null);

      const payload = {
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
            : form.authType === "oauth"
            ? {
                authorizeUrl: form.authorizeUrl.trim(),
                tokenUrl: form.tokenUrl.trim(),
                clientId: form.clientId.trim(),
                scopes: form.scopes.trim() || undefined,
              }
            : undefined,
      };

      let target: ToolIntegration | null = integration ?? createdIntegration;
      if (isEdit && integration) {
        target = await updateCustomIntegration(integration.id, payload);
      } else if (!target) {
        target = await createCustomIntegration(payload);
        setCreatedIntegration(target);
      } else {
        target = await updateCustomIntegration(target.id, payload);
        setCreatedIntegration(target);
      }

      // One-step flow: test+connect while saving (for non-OAuth connectors).
      if (!isEdit && target && form.authType !== "oauth") {
        const credsToSend = Object.fromEntries(
          Object.entries(credentials).filter(([, v]) => typeof v === "string" && v.trim().length > 0),
        );
        if (form.authType !== "none" || Object.keys(credsToSend).length > 0) {
          await connectTool(target.providerId, credsToSend);
        } else {
          // no-auth connector: still test+save by connecting with empty creds
          await connectTool(target.providerId, {});
        }
      }

      await onCreated?.();
      onOpenChange(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save custom connector.");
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
          <DialogTitle>{isEdit ? "Edit custom connector" : "Add custom connector"}</DialogTitle>
          <DialogDescription>
            {isEdit
              ? "Update the MCP server URL or auth configuration. Saved credentials remain unless you reconnect."
              : "Connect any MCP server by providing its URL and authentication type. Credentials are stored after you connect."}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-2">
          {!isEdit && (
            <div className="space-y-2">
              <Label htmlFor="custom-preset">Preset (optional)</Label>
              <select
                id="custom-preset"
                defaultValue=""
                onChange={(e) => applyPreset(e.target.value)}
                disabled={isSaving}
                className="h-9 w-full rounded-md border bg-background px-3 text-sm"
              >
                <option value="">Choose a preset...</option>
                {PRESETS.map((preset) => (
                  <option key={preset.id} value={preset.id}>{preset.label}</option>
                ))}
              </select>
              {presetNote && <p className="text-xs text-amber-600 dark:text-amber-400">{presetNote}</p>}
            </div>
          )}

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
                <option key={option.value} value={option.value}>{option.label}</option>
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

          {!isEdit && form.authType !== "oauth" && credentialFieldsForAuth(form.authType).length > 0 && (
            <div className="space-y-3 rounded-lg border bg-muted/20 p-3">
              <p className="text-sm font-medium">Credentials</p>
              <p className="text-xs text-muted-foreground">We&apos;ll test the MCP connection and save only if it succeeds.</p>
              {credentialFieldsForAuth(form.authType).map((field) => (
                <div key={field.key} className="space-y-2">
                  <Label htmlFor={`custom-cred-${field.key}`}>{field.label}</Label>
                  <Input
                    id={`custom-cred-${field.key}`}
                    type={field.type}
                    value={credentials[field.key] ?? ""}
                    onChange={(e) => setCredentialField(field.key, e.target.value)}
                    placeholder={`Enter ${field.label.toLowerCase()}`}
                    disabled={isSaving}
                    autoComplete="off"
                  />
                </div>
              ))}
            </div>
          )}

          {!isEdit && form.authType === "none" && (
            <p className="text-xs text-muted-foreground">No credentials required. We&apos;ll test the MCP connection when you save.</p>
          )}

          {!isEdit && form.authType === "oauth" && (
            <p className="text-xs text-muted-foreground">OAuth connectors are created first, then you connect with OAuth from the connector.</p>
          )}

          {error && (
            <div className="rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive">
              {error}
            </div>
          )}
        </div>

        <DialogFooter className="flex-col gap-2 sm:flex-row sm:justify-between">
          <div>
            {isEdit && integration && onEditCredentials && (
              <Button
                type="button"
                variant="outline"
                onClick={() => onEditCredentials(integration)}
                disabled={isSaving}
                className="w-full sm:w-auto"
              >
                Update credentials
              </Button>
            )}
          </div>
          <div className="flex w-full flex-col-reverse gap-2 sm:w-auto sm:flex-row">
            <Button variant="ghost" onClick={() => onOpenChange(false)} disabled={isSaving} className="w-full sm:w-auto">
              Cancel
            </Button>
            <Button onClick={() => void handleSubmit()} disabled={isSaving} className="w-full sm:w-auto">
              {isSaving ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  {isEdit ? "Saving..." : (form.authType === "oauth" ? "Creating..." : "Testing & connecting...")}
                </>
              ) : isEdit ? "Save changes" : (form.authType === "oauth" ? "Create connector" : "Save & connect")}
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
