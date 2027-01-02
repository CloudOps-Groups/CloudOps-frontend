export type ToolSource = "custom" | "mcp";

export type ToolStatus =
  | "connected"
  | "available"
  | "not_available"
  | "error";

export interface ToolConnectionField {
  key: string;
  label: string;
  type: string;
  required?: boolean;
  secret?: boolean;
}

export interface ToolConnectionSchema {
  fields: ToolConnectionField[];
}

export interface DevOpsTool {
  id: string;
  name: string;
  description: string;
  sourceType: ToolSource;
  connectionSchema: ToolConnectionSchema;
  status: ToolStatus;
}

export interface ToolConnection {
  id: string;
  integrationId: string;
  providerId: string;
  connectionName: string;
  status: "connected" | "error" | "disabled";
  metadata: Record<string, unknown>;
  createdAt: string;
  updatedAt: string;
}

export type CustomAuthType =
  | "none"
  | "bearer"
  | "basic"
  | "custom_header"
  | "oauth";

export interface CustomAuthConfig {
  headerName?: string;
  valuePrefix?: string;
  authorizeUrl?: string;
  tokenUrl?: string;
  scopes?: string;
  clientId?: string;
}

export interface ToolIntegration {
  id: string;
  providerId: string;
  name: string;
  description: string;
  sourceType: ToolSource | "mcp_custom";
  connectionSchema: ToolConnectionSchema;
  isEnabled: boolean;
  status: ToolStatus;
  connection: ToolConnection | null;
  isCustom?: boolean;
  mcpUrl?: string;
  authType?: CustomAuthType;
  authConfig?: CustomAuthConfig;
  lastTestedAt?: string | null;
  lastTestStatus?: string | null;
  lastTestToolCount?: number | null;
  lastTestError?: string | null;
  createdAt?: string;
  updatedAt?: string;
}

export interface CreateCustomIntegrationRequest {
  name: string;
  description?: string;
  mcpUrl: string;
  authType: CustomAuthType;
  authConfig?: CustomAuthConfig;
}