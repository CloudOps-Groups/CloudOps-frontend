import { apiFetch } from "./client";

import type {
  CreateCustomIntegrationRequest,
  ToolConnection,
  ToolIntegration,
} from "@/src/lib/types/tool";

export async function getToolIntegrations(): Promise<
  ToolIntegration[]
> {
  const response = await apiFetch("/api/tools/integrations");

  if (!response.ok) {
    const errorBody = await response.json().catch(() => null);

    throw new Error(
      errorBody?.error ||
        `Failed to fetch tool integrations (${response.status})`,
    );
  }

  const data = await response.json();

  return data.integrations ?? data;
}

export async function getToolConnections(): Promise<
  ToolConnection[]
> {
  const response = await apiFetch("/api/tools/connections");

  if (!response.ok) {
    const errorBody = await response.json().catch(() => null);

    throw new Error(
      errorBody?.error ||
        `Failed to fetch tool connections (${response.status})`,
    );
  }

  const data = await response.json();

  return data.connections ?? data;
}

export async function connectTool(
  providerId: string,
  credentials: Record<string, string>,
  connectionName = "Default",
): Promise<ToolConnection> {
  const response = await apiFetch(
    `/api/tools/${encodeURIComponent(providerId)}/connect`,
    {
      method: "POST",
      body: JSON.stringify({
        credentials,
        connectionName,
      }),
    },
  );

  if (!response.ok) {
    const errorBody = await response.json().catch(() => null);

    throw new Error(
      errorBody?.error ||
        `Failed to connect ${providerId} (${response.status})`,
    );
  }

  const data = await response.json();

  return data.connection ?? data;
}

export async function updateTool(
  providerId: string,
  credentials: Record<string, string>,
): Promise<ToolConnection> {
  const response = await apiFetch(
    `/api/tools/${encodeURIComponent(providerId)}/connect`,
    {
      method: "PUT",
      body: JSON.stringify({ credentials }),
    },
  );

  if (!response.ok) {
    const errorBody = await response.json().catch(() => null);

    throw new Error(
      errorBody?.error ||
        `Failed to update ${providerId} credentials (${response.status})`,
    );
  }

  const data = await response.json();

  return data.connection ?? data;
}

export async function disconnectTool(
  providerId: string,
): Promise<void> {
  const response = await apiFetch(
    `/api/tools/${encodeURIComponent(providerId)}/connect`,
    {
      method: "DELETE",
    },
  );

  if (!response.ok) {
    const errorBody = await response.json().catch(() => null);

    throw new Error(
      errorBody?.error ||
        `Failed to disconnect ${providerId} (${response.status})`,
    );
  }
}

export async function createCustomIntegration(
  payload: CreateCustomIntegrationRequest,
): Promise<ToolIntegration> {
  const response = await apiFetch("/api/tools/custom-integrations", {
    method: "POST",
    body: JSON.stringify(payload),
  });

  const data = await response.json().catch(() => null);

  if (!response.ok) {
    throw new Error(
      data?.error ||
        `Failed to create custom connector (${response.status})`,
    );
  }

  return data.integration ?? data;
}

export async function updateCustomIntegration(
  id: string,
  payload: CreateCustomIntegrationRequest,
): Promise<ToolIntegration> {
  const response = await apiFetch(`/api/tools/custom-integrations/${encodeURIComponent(id)}`, {
    method: "PUT",
    body: JSON.stringify(payload),
  });

  const data = await response.json().catch(() => null);

  if (!response.ok) {
    throw new Error(
      data?.error ||
        `Failed to update custom connector (${response.status})`,
    );
  }

  return data.integration ?? data;
}

export async function testCustomMCPConnection(payload: {
  id?: string;
  mcpUrl: string;
  authType: string;
  authConfig?: Record<string, unknown>;
  credentials?: Record<string, string>;
  useSavedCredentials?: boolean;
}): Promise<{ ok: boolean; toolCount: number; tools: string[] }> {
  const response = await apiFetch("/api/tools/custom-integrations/test", {
    method: "POST",
    body: JSON.stringify(payload),
  });
  const data = await response.json().catch(() => null);
  if (!response.ok) {
    throw new Error(data?.error || `Failed to test MCP connection (${response.status})`);
  }
  return data;
}

export async function startCustomOAuth(id: string, clientSecret?: string): Promise<{ authorizationUrl: string }> {
  const response = await apiFetch(`/api/tools/custom-integrations/${encodeURIComponent(id)}/oauth/start`, {
    method: "POST",
    body: JSON.stringify({ clientSecret: clientSecret || undefined }),
  });
  const data = await response.json().catch(() => null);
  if (!response.ok) {
    throw new Error(data?.error || `Failed to start OAuth flow (${response.status})`);
  }
  return data;
}

export async function deleteCustomIntegration(id: string): Promise<void> {
  const response = await apiFetch(
    `/api/tools/custom-integrations/${encodeURIComponent(id)}`,
    { method: "DELETE" },
  );

  const data = await response.json().catch(() => null);

  if (!response.ok) {
    throw new Error(
      data?.error ||
        `Failed to delete custom connector (${response.status})`,
    );
  }
}