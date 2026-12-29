# CloudOps Frontend

Next.js 16 (App Router) web interface for **CloudOps AI**, enabling authenticated users to manage LLM provider credentials, connect DevOps MCP integrations, and run AI-assisted operations conversations through `CloudOps-backend`.

## Table of Contents

- [1. Project Overview](#1-project-overview)
- [2. High-Level Architecture](#2-high-level-architecture)
  - [2.1 System Architecture](#21-system-architecture)
  - [2.2 Frontend Internal Architecture](#22-frontend-internal-architecture)
  - [2.3 External Service Communication](#23-external-service-communication)
- [3. Low-Level Design](#3-low-level-design)
  - [3.1 Application Lifecycle and Request Flows](#31-application-lifecycle-and-request-flows)
  - [3.2 Repository Structure](#32-repository-structure)
  - [3.3 Important File and Component Explanations](#33-important-file-and-component-explanations)
  - [3.4 Important Implementation Details](#34-important-implementation-details)
- [4. Setup and Development](#4-setup-and-development)
  - [4.1 Prerequisites](#41-prerequisites)
  - [4.2 Environment Configuration](#42-environment-configuration)
  - [4.3 Installation and Startup](#43-installation-and-startup)
  - [4.4 Service Dependencies](#44-service-dependencies)
  - [4.5 Development and Troubleshooting](#45-development-and-troubleshooting)

---

## 1. Project Overview

**CloudOps Frontend** is the browser-based workspace for the CloudOps AI platform. It gives engineers a single chat interface to ask questions about infrastructure, connect their own LLM provider keys (or a public HTTPS Ollama endpoint), configure DevOps tool integrations (such as GitHub, Jenkins, and Kubernetes via backend-served schemas), and revisit past conversations.

### What It Solves

Managing cloud operations across multiple LLM providers and DevOps tools normally requires switching terminals, dashboards, and local secrets. The frontend abstracts those workflows behind a unified authenticated UI without ever storing provider API keys, tool secrets, or encrypted credentials in the browser.

### Primary Responsibilities & Implemented Features

- **Supabase authentication**: Email/password sign-in and sign-up via `@supabase/auth-ui-react`, session restoration, client-side route protection (`AuthGuard`), and sign-out.
- **Persistent chat workspace**: Lazy conversation creation on first message, full chat history sidebar (open, inline rename, delete), automatic title generation on new chats, streamed assistant responses with a Stop control and tool-activity indicators, and rich GFM Markdown rendering with copyable code blocks.
- **Bring-Your-Own-Key (BYOK) LLM management**: Lists available providers from the backend, lets users add/replace/remove encrypted API keys (or Ollama public HTTPS base URLs), detects invalid-key errors, and auto-selects configured models.
- **Schema-driven DevOps integration management**: Loads enabled integrations dynamically from the backend, renders credential forms from each integration's `connectionSchema.fields`, and supports connect, replace credentials, and disconnect flows.
- **UI quality-of-life**: Collapsible sidebar, light/dark/system theming (`next-themes`), auto-growing composer textarea, collapsible long user prompts, smart auto-scrolling with a jump-to-bottom button, and `<think>`/`<thinking>` tag stripping on assistant responses.

*Not yet implemented (present only as UI or unused stubs):* file attachment uploads (picker/preview UI only) and dashboard/monitoring pages.

### Technology Stack

| Category | Packages / Tools |
| --- | --- |
| Framework & Runtime | Next.js `16.3.1` (App Router), React `19.2.8`, TypeScript `5` (`strict: true`) |
| Styling & UI Primitives | Tailwind CSS v4 (`@tailwindcss/postcss`), `shadcn` (`base-nova` / `@base-ui/react`), `lucide-react`, `next-themes`, `tw-animate-css` |
| Auth | `@supabase/supabase-js`, `@supabase/auth-ui-react`, `@supabase/auth-ui-shared` |
| Markdown Rendering | `react-markdown`, `remark-gfm` (`rehype-highlight` is installed but not currently wired) |
| Linting | ESLint `9` with `eslint-config-next` (core-web-vitals + TypeScript) |

### Platform Responsibility Boundaries

| Component | Role |
| --- | --- |
| **`CloudOps-frontend`** | Browser UI, Supabase Auth login/session state, client-side API calls with Bearer JWTs, in-memory provider/model caching, and Markdown rendering |
| **`CloudOps-backend`** | JWT verification, AES-256-GCM encryption/decryption at rest, PostgreSQL/pgvector persistence, 15-min caches, and forwarding to the AI server |
| **`CloudOps-ai-server`** | LLM provider adapters, model discovery, Gemini embedding generation, 3-stage dynamic MCP tool selection, and tool execution |
| **External Integrations** | Remote MCP servers for GitHub, Jenkins, and Kubernetes (contacted exclusively by `CloudOps-ai-server`, never by the frontend) |

---

## 2. High-Level Architecture

### 2.1 System Architecture

The frontend communicates directly with only two services: **Supabase Auth** (for login, signup, and session tokens) and **`CloudOps-backend`** (for all application data, credentials, and AI requests). It never calls `CloudOps-ai-server`, LLM providers, or DevOps MCP servers directly.

```mermaid
flowchart LR
    User["User / Browser"]
    FE["CloudOps-frontend\n(Next.js 16 / React 19)"]
    SupaAuth["Supabase Auth"]
    BE["CloudOps-backend\n(Express 5 REST API)"]
    DB["Supabase Postgres\n& pgvector"]
    AI["CloudOps-ai-server\n(FastAPI)"]
    Ext["LLM Providers &\nRemote MCP Servers\n(GitHub, Jenkins, K8s)"]

    User --> FE
    FE <-->|"Email/Password Auth\n& Session JWT"| SupaAuth
    FE -->|"REST JSON + Bearer JWT\n(NEXT_PUBLIC_API_BASE_URL)"| BE
    BE <-->|"JWT verify, encrypted secrets,\nchats & context"| DB
    BE <-->|"Server-to-server JSON\n(chat, titles, models, embeddings)"| AI
    AI <-->|"Inference & MCP Tool Calls"| Ext
```

### 2.2 Frontend Internal Architecture

All routes in `src/app/` are client-driven views (`"use client"` for `page.tsx` and `login/page.tsx`) layered over feature components, custom hooks, typed REST modules, and thin in-memory caches.

```mermaid
flowchart TD
    subgraph App["App Router (src/app/)"]
        Layout["layout.tsx\n(ThemeProvider)"]
        Login["login/page.tsx\n(Supabase Auth UI)"]
        Home["page.tsx\n(AuthGuard + useChats)"]
    end

    subgraph Components["Feature & UI Components (src/components/)"]
        AuthGuard["auth/AuthGuard.tsx"]
        Sidebar["sidebar/Sidebar.tsx"]
        Chat["chat/\nChatArea, ChatComposer,\nChatMessages, ChatMessage"]
        Models["model-selector/\nModelSelector,\nModelConnectionDialog"]
        Tools["tools/\nToolsSelector,\nToolConnectionDialog"]
        UI["ui/\nshadcn + @base-ui/react primitives"]
    end

    subgraph State["Hooks & In-Memory Caches (src/lib/)"]
        Hooks["hooks/\nuseChats, useAIProviders,\nuseAIModels, useModelTokens,\nuseModelTokenActions"]
        Caches["api/providerCache.ts\napi/modelCache.ts"]
    end

    subgraph Data["API Clients & Auth (src/lib/)"]
        ApiMods["api/\nchat, providers, models,\nmodelService, modelTokens, tools"]
        Client["api/client.ts\n(apiFetch + Bearer JWT)"]
        SupaClient["supabase/client.ts"]
    end

    Layout --> Login
    Layout --> Home
    Home --> AuthGuard
    AuthGuard --> Sidebar
    AuthGuard --> Chat
    Chat --> Models
    Chat --> Tools
    Sidebar --> UI
    Chat --> UI
    Models --> UI
    Tools --> UI

    Home --> Hooks
    Models --> Hooks
    Hooks --> ApiMods
    Tools --> ApiMods
    Hooks --> Caches
    ApiMods --> Caches
    ApiMods --> Client
    Client --> SupaClient
    Login --> SupaClient
    AuthGuard --> SupaClient
    Sidebar --> SupaClient
```

- **State management**: Local React state and custom hooks (`useChats`, `useAIProviders`, `useAIModels`, `useModelTokens`, `useModelTokenActions`). There is no Redux, Zustand, or React Query; `useChats` is instantiated once in `src/app/page.tsx` and passed to `Sidebar` and `ChatArea`.
- **Styling layer**: Tailwind CSS v4 with OKLCH CSS variables in `src/app/globals.css`, wrapped by `next-themes` (`ThemeProvider`) and shared `shadcn/ui` primitives in `src/components/ui/`.
- **Types & utilities**: Shared interfaces in `src/lib/types/model.ts` and `src/lib/types/tool.ts`, plus the `cn()` class-merging helper in `src/lib/utils.ts`.

### 2.3 External Service Communication

- **Protocol**: Standard **REST over HTTP/HTTPS with JSON payloads** plus **SSE streaming** for chat replies (`fetch` + `ReadableStream`). There are no WebSockets; every non-streaming endpoint awaits a full JSON response.
- **Auth propagation**: Every backend request goes through `apiFetch()` in `src/lib/api/client.ts`, which calls `supabase.auth.getSession()` and injects `Authorization: Bearer <session.access_token>` (plus `Content-Type: application/json` whenever a request `body` is present).
- **AI request initiation**: The frontend sends chat prompts to `POST /api/chat/stream` on `CloudOps-backend` with `{ message, chatId, model, provider }` (falling back to `POST /api/chat` if streaming is unavailable). The backend attaches decrypted provider/tool credentials and retrieved context before forwarding to `CloudOps-ai-server`.
- **Response rendering**: `streamChatMessage()` parses SSE `token`, `tool_start`, `tool_result`, `done`, and `error` events; `ChatArea.tsx` renders tokens incrementally, shows tool activity, supports cancelling via `AbortController` (keeping the partial reply), strips `<think>`/`<thinking>` blocks, persists the assistant message via `POST /api/chats/:chatId/messages`, and renders it via `react-markdown` + `remark-gfm`.
- **Tool connections**: `ToolsSelector.tsx` loads enabled integrations from `GET /api/tools/integrations` and submits credentials directly to `POST`/`PUT`/`DELETE /api/tools/:providerId/connect`. Stored credentials are never returned to the frontend.

---

## 3. Low-Level Design

### 3.1 Application Lifecycle and Request Flows

#### Application Initialization & Authentication Workflow

No server-side middleware or registration route exists inside Next.js; authentication and route protection run client-side via Supabase Auth.

```mermaid
sequenceDiagram
    actor User
    participant Browser as Next.js App (layout.tsx)
    participant Guard as AuthGuard / page.tsx
    participant Login as login/page.tsx
    participant Supa as Supabase Auth
    participant BE as CloudOps-backend

    User->>Browser: Open "/"
    Browser->>Guard: Render ThemeProvider -> AuthGuard
    Guard->>Supa: supabase.auth.getSession()
    alt No active session
        Guard-->>Login: router.replace("/login")
        User->>Login: Sign in or Sign up (Auth UI)
        Login->>Supa: Authenticate (email/password)
        Supa-->>Login: SIGNED_IN event + session JWT
        Login-->>Guard: router.replace("/")
    end
    Guard->>Supa: Subscribe onAuthStateChange()
    Guard-->>User: Render Sidebar + ChatArea
    par Initial workspace loading
        Guard->>BE: GET /api/chats (useChats)
        Guard->>BE: GET /api/models/ (useAIProviders)
        Guard->>BE: GET /api/model-tokens (useModelTokens)
        Guard->>BE: GET /api/tools/integrations (ToolsSelector)
    end
    User->>Guard: Click Logout (Sidebar)
    Guard->>Supa: supabase.auth.signOut()
    Guard-->>Login: router.replace("/login")
```

**Step-by-step summary:**
1. `src/app/layout.tsx` mounts `ThemeProvider` (`defaultTheme="system"`, `enableSystem`).
2. `src/app/page.tsx` wraps `Sidebar` and `ChatArea` in `AuthGuard`. While checking session state, `AuthGuard` renders a centered spinner.
3. Unauthenticated users are redirected to `/login`, which renders `@supabase/auth-ui-react` with `providers={[]}` (email/password only; no OAuth providers configured).
4. Once authenticated, `useChats`, `useAIProviders`, `useModelTokens`, and `ToolsSelector` load initial state concurrently via `apiFetch()`.
5. If a session ends (`onAuthStateChange` reports no session) or the user clicks **Logout** in `Sidebar.tsx`, the user is redirected back to `/login`.

---

#### Chat and AI Interaction Workflow

```mermaid
sequenceDiagram
    actor User
    participant Composer as ChatComposer.tsx
    participant Area as ChatArea.tsx
    participant Hook as useChats.ts
    participant API as src/lib/api/chat.ts
    participant BE as CloudOps-backend

    User->>Composer: Type message & press Enter / Send
    Composer->>Area: onSend({ message, model, provider })
    Area->>Hook: ensureChat(provider, model)
    alt New chat (no currentChatId)
        Hook->>API: createChat(provider, model)
        API->>BE: POST /api/chats
        BE-->>Hook: 201 { chat }
    end
    Area->>Hook: saveMessage(chat.id, "user", trimmedContent)
    Hook->>API: addChatMessage(chat.id, "user", content)
    API->>BE: POST /api/chats/:chatId/messages
    BE-->>Hook: 201 { message } (appended to UI)
    opt First message (isNewChat)
        Area->>Hook: generateTitle(chat.id, content, provider, model)
        Hook->>API: generateChatTitle(...)
        API->>BE: POST /api/chats/:chatId/title
        BE-->>Hook: 200 { chat } (updates sidebar title)
    end
    Note over Area: setIsGenerating(true) -> shows Generating indicator
    Area->>API: sendChatMessage({ message, chatId, model, provider })
    API->>BE: POST /api/chat
    BE-->>API: 200 { response }
    Note over Area: cleanModelResponse() strips think/thinking tags
    Area->>Hook: saveMessage(chat.id, "assistant", cleanedResponse)
    Hook->>API: addChatMessage(chat.id, "assistant", cleanedResponse)
    API->>BE: POST /api/chats/:chatId/messages
    BE-->>Hook: 201 { message }
    Note over Area: setIsGenerating(false)
    Area-->>User: ChatMessages / ChatMessage renders Markdown
```

**Step-by-step summary:**
1. `ChatComposer.tsx` enables sending only when `message.trim()` is non-empty, `selectedModel !== null`, and neither `isGenerating` nor `messagesLoading` is true.
2. `ChatArea.tsx` lazily creates the DB chat record via `ensureChat()` only when the user actually sends the first message.
3. The user message is saved immediately (`POST /api/chats/:chatId/messages`) so it appears in the thread before AI generation finishes.
4. For the first message of a new chat, `generateTitle()` runs sequentially (errors are caught and logged so title failures do not block chat generation).
5. `sendChatMessage()` calls `POST /api/chat` and waits for the full non-streaming JSON `{ response }`.
6. `cleanModelResponse()` strips `<think>...</think>` and `<thinking>...</thinking>` blocks (including unclosed trailing tags), then saves and renders the assistant response.
7. Errors during `handleSendMessage` are logged to `console.error`; `isGenerating` resets in `finally`.

---

#### Model Provider Selection & Credential Workflow

```mermaid
sequenceDiagram
    actor User
    participant Sel as ModelSelector.tsx
    participant Dialog as ModelConnectionDialog.tsx
    participant Hooks as useModelTokens /\nuseModelTokenActions /\nuseAIModels
    participant API as modelTokens.ts /\nmodelService.ts
    participant BE as CloudOps-backend

    Sel->>Hooks: Load providers + token statuses
    Note over Sel: Auto-selects first configured provider
    Hooks->>API: getAvailableModels(provider)
    alt Present in frontend modelCache
        API-->>Hooks: Cached AIModel[]
    else Cache miss
        API->>BE: GET /api/models/:provider
        BE-->>API: { provider, models, cached }
        API-->>Hooks: Save in modelCache & return
    end
    Note over Sel: Auto-selects models[0] if current model invalid
    User->>Sel: Click Connect / Manage API key (or Ollama URL)
    Sel->>Dialog: Open dialog for selected provider
    User->>Dialog: Enter key / public HTTPS URL & submit
    Dialog->>Hooks: save(provider.id, trimmedValue)
    Hooks->>API: saveModelToken(provider, token)
    API->>BE: POST /api/model-tokens/:provider
    BE-->>API: 201 { id, provider, isConfigured }
    Note over API,Hooks: Clears frontend modelCache for provider
    Dialog->>Sel: onChanged() -> refreshTokens() & re-fetch models
```

If `GET /api/models/:provider` returns an error matching `/invalid_api_key|invalid api key|unauthorized|invalid.*key/i` (for non-Ollama providers), `ModelSelector.tsx` adds that provider ID to `invalidProviders`, clears the selected model, and prompts reconnection.

---

#### Tool Connection Workflow

```mermaid
sequenceDiagram
    actor User
    participant Sel as ToolsSelector.tsx
    participant Dlg as ToolConnectionDialog.tsx
    participant API as src/lib/api/tools.ts
    participant BE as CloudOps-backend

    Sel->>API: getToolIntegrations() (on mount)
    API->>BE: GET /api/tools/integrations
    BE-->>Sel: { integrations } with connectionSchema & status
    Note over Sel: Shows connected count & status badges
    User->>Sel: Click integration row
    alt status is "available" or "error"
        Sel->>Dlg: Open in mode="connect"
    else status is "connected"
        Sel->>Dlg: Open in mode="edit"
    end
    Note over Dlg: Dynamically builds inputs from connectionSchema.fields
    User->>Dlg: Fill fields & submit (or click Disconnect)
    Dlg->>Dlg: Check all field.required entries are non-empty
    alt Connect
        Dlg->>API: connectTool(providerId, values)
        API->>BE: POST /api/tools/:providerId/connect
    else Update credentials
        Dlg->>API: updateTool(providerId, values)
        API->>BE: PUT /api/tools/:providerId/connect
    else Disconnect
        Dlg->>API: disconnectTool(providerId)
        API->>BE: DELETE /api/tools/:providerId/connect
    end
    BE-->>Dlg: Success JSON (no secrets returned)
    Dlg->>Sel: onConnected() -> reload getToolIntegrations()
```

---

#### Conversation Management Workflow (`Sidebar.tsx`)

- **Open chat**: Clicking a conversation calls `openChat(chatId)` (`GET /api/chats/:chatId/messages`), shows a loading state in `ChatArea`, and renders history. *(Known quirk: `Sidebar.tsx` calls `openChat(chatId)` and then calls `onChatSelect?.(chatId)`, which in `page.tsx` calls `chatState.openChat(chatId)` a second time.)*
- **Rename chat**: Row menu (`Ellipsis`) → **Edit title** switches the row to an inline `<input>`, saving via `editChatTitle(chatId, title)` (`PATCH /api/chats/:chatId`).
- **Delete chat**: Row menu → **Delete chat** calls `removeChat(chatId)` (`DELETE /api/chats/:chatId`); if it was the active chat, `onNewChat()` resets the workspace.
- **New chat**: Clicking **New Chat** invokes `resetChatRef.current()` (registered by `ChatArea.tsx`), clearing `currentChatId`, `messages`, and `isGenerating`.

---

### 3.2 Repository Structure

```text
CloudOps-frontend/
|
+-- public/
|   +-- logo.png                               # Static brand asset
|
+-- src/
|   +-- app/                                   # Next.js App Router pages, layout & theme CSS
|   |   +-- globals.css
|   |   +-- layout.tsx
|   |   +-- page.tsx
|   |   +-- login/
|   |       +-- page.tsx
|   |
|   +-- components/
|   |   +-- auth/
|   |   |   +-- AuthGuard.tsx                  # Client-side session guard
|   |   +-- chat/
|   |   |   +-- ChatArea.tsx                   # Chat orchestration, empty/loading UI & scroll
|   |   |   +-- ChatComposer.tsx               # Input box, selectors & UI-only file picker
|   |   |   +-- ChatMessages.tsx               # Accessible message list container
|   |   |   +-- ChatMessage.tsx                # User bubble collapse + GFM Markdown renderer
|   |   +-- model-selector/
|   |   |   +-- ModelSelector.tsx              # Active provider/model dropdown & auto-selection
|   |   |   +-- ModelConnectionDialog.tsx      # Active API key / Ollama URL dialog
|   |   +-- models/
|   |   |   +-- ModelConnectionDialog.tsx      # Legacy unused mock dialog
|   |   +-- sidebar/
|   |   |   +-- Sidebar.tsx                    # Collapsible history, rename/delete & settings
|   |   +-- theme/
|   |   |   +-- ThemeProvider.tsx              # next-themes wrapper
|   |   |   +-- ThemeToggle.tsx                # Light/dark toggle button
|   |   +-- tools/
|   |   |   +-- ToolsSelector.tsx              # Integration dropdown & status indicators
|   |   |   +-- ToolConnectionDialog.tsx       # Schema-driven connect/edit/disconnect dialog
|   |   +-- ui/                                # shadcn/ui (base-nova / @base-ui/react) primitives
|   |       +-- button.tsx
|   |       +-- dialog.tsx
|   |       +-- dropdown-menu.tsx
|   |       +-- input.tsx
|   |       +-- label.tsx
|   |       +-- scroll-area.tsx
|   |       +-- textarea.tsx
|   |       +-- tooltip.tsx
|   |
|   +-- lib/
|       +-- api/                               # Typed REST wrappers & in-memory caches
|       |   +-- auth.ts                        # Unused email/password Supabase helpers
|       |   +-- chat.ts
|       |   +-- client.ts                      # apiFetch() with Bearer JWT injection
|       |   +-- modelCache.ts
|       |   +-- modelService.ts
|       |   +-- models.ts
|       |   +-- modelTokens.ts
|       |   +-- providerCache.ts
|       |   +-- providers.ts
|       |   +-- tools.ts
|       +-- config/
|       |   +-- featureFlags.ts                # Unused USE_DUMMY_DATA flag
|       +-- data/
|       |   +-- dummyChat.ts                   # Unused mock chat responses
|       +-- hooks/                             # Data & state hooks
|       |   +-- useAIModels.ts
|       |   +-- useAIProviders.ts
|       |   +-- useChats.ts
|       |   +-- useModelTokenActions.ts
|       |   +-- useModelTokens.ts
|       +-- supabase/
|       |   +-- client.ts                      # Singleton browser Supabase client
|       +-- types/
|       |   +-- model.ts
|       |   +-- tool.ts
|       +-- utils.ts                           # cn() Tailwind class helper
|
+-- .env.example
+-- components.json
+-- eslint.config.mjs
+-- next.config.ts
+-- package.json
+-- postcss.config.mjs
+-- tsconfig.json
+-- README.md
```

---

### 3.3 Important File and Component Explanations

#### App Entry Points, Routing & Layout

- **[`src/app/layout.tsx`](src/app/layout.tsx)**: Root layout exporting `metadata` (`CloudOps AI`) and wrapping children with `ThemeProvider`. Uses `suppressHydrationWarning` on `<html>` for `next-themes`.
- **[`src/app/globals.css`](src/app/globals.css)**: Defines Tailwind v4 `@theme inline` tokens, soft-graphite light theme and neutral dark theme OKLCH CSS variables, and `.chat-table` styling used by Markdown tables.
- **[`src/app/page.tsx`](src/app/page.tsx)**: Main workspace wrapped in `AuthGuard`. Owns the single `useChats()` instance (`chatState`), wires `Sidebar` and `ChatArea`, and links the sidebar's **New Chat** button to `ChatArea`'s reset handler via `resetChatRef`.
- **[`src/app/login/page.tsx`](src/app/login/page.tsx)**: Branded split-panel login page rendering Supabase `<Auth>` (`ThemeSupa`, `providers={[]}`). Checks existing session on mount and redirects to `/` when `SIGNED_IN` fires.

#### Auth & Theme Components

- **[`src/components/auth/AuthGuard.tsx`](src/components/auth/AuthGuard.tsx)**: Checks `supabase.auth.getSession()` and subscribes to `onAuthStateChange()`. Redirects unauthenticated visitors to `/login` and renders a spinner until verified.
- **[`src/components/theme/ThemeProvider.tsx`](src/components/theme/ThemeProvider.tsx)** & **[`src/components/theme/ThemeToggle.tsx`](src/components/theme/ThemeToggle.tsx)**: Configure `next-themes` (`attribute="class"`, `defaultTheme="system"`, `enableSystem`) and toggle between light/dark modes from the sidebar footer.

#### Chat Components (`src/components/chat/`)

- **[`src/components/chat/ChatArea.tsx`](src/components/chat/ChatArea.tsx)**: Coordinates the full send lifecycle (`ensureChat` → `saveMessage("user")` → `generateTitle` on new chat → `sendChatMessage` → `cleanModelResponse` → `saveMessage("assistant")`). Memoizes message objects via `useMemo` to avoid unintended scrolling on re-renders, auto-scrolls only when within `180px` of the bottom, and displays a jump-to-bottom button when scrolled >`250px` away.
- **[`src/components/chat/ChatComposer.tsx`](src/components/chat/ChatComposer.tsx)**: Auto-resizes the prompt textarea up to `240px`, hosts `ToolsSelector` and `ModelSelector`, submits on `Enter` (newlines on `Shift+Enter`), and tracks up to `10` attached files locally in preview cards (not sent in the API payload yet).
- **[`src/components/chat/ChatMessages.tsx`](src/components/chat/ChatMessages.tsx)**: Accessible container (`role="log"`, `aria-live="polite"`) that renders `ChatMessage` items and smoothly scrolls to the bottom whenever `messages` changes.
- **[`src/components/chat/ChatMessage.tsx`](src/components/chat/ChatMessage.tsx)**:
  - **User messages**: Rounded bubble capped at `240px` height with `ResizeObserver`-driven **Read more / Show less** toggle.
  - **Assistant messages**: Rendered through `react-markdown` with `remark-gfm` and styled custom elements for headings, lists, blockquotes, links (`target="_blank"`), tables, and a `CodeBlock` with copy-to-clipboard button.

#### Model Selector & Tool Integration Components

- **[`src/components/model-selector/ModelSelector.tsx`](src/components/model-selector/ModelSelector.tsx)**: Combines `useAIProviders()`, `useModelTokens()`, and `useAIModels()`. Auto-selects the first configured provider and first returned model, tracks regex-detected invalid API keys in `invalidProviders`, and opens `ModelConnectionDialog`.
- **[`src/components/model-selector/ModelConnectionDialog.tsx`](src/components/model-selector/ModelConnectionDialog.tsx)**: Active dialog for saving, replacing, or deleting provider credentials via `useModelTokenActions()`. Switches input type/copy for Ollama (`type="url"`, public HTTPS base URL only) vs. API-key providers (password input with show/hide toggle). Never displays previously saved values.
- **[`src/components/models/ModelConnectionDialog.tsx`](src/components/models/ModelConnectionDialog.tsx)**: Legacy unused mock dialog (simulates connection with `setTimeout` and shows `http://localhost:11434`). Safe to ignore when updating the active flow.
- **[`src/components/tools/ToolsSelector.tsx`](src/components/tools/ToolsSelector.tsx)**: Fetches `getToolIntegrations()` on mount, counts connected integrations, renders status indicators (`connected`, `available`, `error`, `not_available`), and opens `ToolConnectionDialog` in `"connect"` or `"edit"` mode.
- **[`src/components/tools/ToolConnectionDialog.tsx`](src/components/tools/ToolConnectionDialog.tsx)**: Renders inputs dynamically from `tool.connectionSchema.fields` (`password` when `type === "password"` or `secret === true`). Validates required fields client-side before calling `connectTool()`, `updateTool()`, or `disconnectTool()`. On `"edit"`, requires re-entering all required fields because existing secrets are never returned.

#### Sidebar

- **[`src/components/sidebar/Sidebar.tsx`](src/components/sidebar/Sidebar.tsx)**: Collapsible rail (`w-72` / `w-16`) that loads the signed-in user's email via `supabase.auth.getUser()`, lists recent chats, handles inline title editing and chat deletion, hosts the `ThemeToggle`, and exposes a settings popover with **Logout**.

#### API Clients & Caches (`src/lib/api/` & `src/lib/supabase/`)

- **[`src/lib/supabase/client.ts`](src/lib/supabase/client.ts)**: Exports singleton `supabase` client configured with `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`.
- **[`src/lib/api/client.ts`](src/lib/api/client.ts)**: Exports `apiFetch(path, options)`. Resolves `API_BASE_URL` from `NEXT_PUBLIC_API_BASE_URL` (defaulting to `http://localhost:8080`), attaches `Content-Type: application/json` when `options.body` is set, and injects `Authorization: Bearer <session.access_token>` when signed in.
- **[`src/lib/api/chat.ts`](src/lib/api/chat.ts)**: Exports `Chat`, `ChatMessage`, `SendChatMessageRequest`, `SendChatMessageResponse`, and typed functions covering all chat/message endpoints:
  - `getChats()` (`GET /api/chats`)
  - `createChat()` (`POST /api/chats`)
  - `getChat()` (`GET /api/chats/:chatId`)
  - `getChatMessages()` (`GET /api/chats/:chatId/messages`)
  - `addChatMessage()` (`POST /api/chats/:chatId/messages`)
  - `updateChatTitle()` (`PATCH /api/chats/:chatId`)
  - `generateChatTitle()` (`POST /api/chats/:chatId/title`)
  - `deleteChat()` (`DELETE /api/chats/:chatId`)
  - `sendChatMessage()` (`POST /api/chat`)
- **[`src/lib/api/providers.ts`](src/lib/api/providers.ts)** & **[`src/lib/api/providerCache.ts`](src/lib/api/providerCache.ts)**: `getAIProviders()` (`GET /api/models/`) paired with a module-level `AIProvider[] | null` cache.
- **[`src/lib/api/models.ts`](src/lib/api/models.ts)**, **[`src/lib/api/modelCache.ts`](src/lib/api/modelCache.ts)** & **[`src/lib/api/modelService.ts`](src/lib/api/modelService.ts)**: `getAIModels(provider)` (`GET /api/models/:provider`) wrapped by `getAvailableModels(provider)` using an in-memory `Map<string, AIModel[]>` cache (no TTL; cleared on token save/delete or page refresh).
- **[`src/lib/api/modelTokens.ts`](src/lib/api/modelTokens.ts)**: `getModelTokenStatuses()` (`GET /api/model-tokens`), `saveModelToken()` (`POST /api/model-tokens/:provider`), and `deleteModelToken()` (`DELETE /api/model-tokens/:provider`). Clears frontend `modelCache` on save/delete.
- **[`src/lib/api/tools.ts`](src/lib/api/tools.ts)**: `getToolIntegrations()` (`GET /api/tools/integrations`), `getToolConnections()` (`GET /api/tools/connections`), `connectTool()` (`POST /api/tools/:providerId/connect`), `updateTool()` (`PUT /api/tools/:providerId/connect`), and `disconnectTool()` (`DELETE /api/tools/:providerId/connect`).
- **[`src/lib/api/auth.ts`](src/lib/api/auth.ts)**: Exports `signUp`, `signIn`, and `signOut` wrappers around Supabase Auth (not imported by `login/page.tsx`, which uses `<Auth>` UI).

#### Custom Hooks & Types (`src/lib/hooks/`, `src/lib/types/`)

- **[`src/lib/hooks/useChats.ts`](src/lib/hooks/useChats.ts)**: Owns `chats`, `currentChatId`, `messages`, `loading`, `messagesLoading`, and `error`. Loads chat list on mount and exposes `loadChats`, `openChat`, `startNewChat`, `ensureChat`, `saveMessage`, `generateTitle`, `editChatTitle`, and `removeChat`.
- **[`src/lib/hooks/useAIProviders.ts`](src/lib/hooks/useAIProviders.ts)**: Initializes from `providerCache` and fetches `getAIProviders()` only once per page lifecycle.
- **[`src/lib/hooks/useAIModels.ts`](src/lib/hooks/useAIModels.ts)**: Fetches models via `getAvailableModels(provider)` when `provider` is set and `enabled` is true; uses a `cancelled` flag to prevent stale state updates on rapid provider switches.
- **[`src/lib/hooks/useModelTokens.ts`](src/lib/hooks/useModelTokens.ts)**: Loads configured token statuses on mount and provides `isConfigured(provider)` and `refresh()`.
- **[`src/lib/hooks/useModelTokenActions.ts`](src/lib/hooks/useModelTokenActions.ts)**: Wraps `saveModelToken` / `deleteModelToken` with `saving`, `deleting`, and `error` state and clears `modelCache`.
- **[`src/lib/types/model.ts`](src/lib/types/model.ts)** & **[`src/lib/types/tool.ts`](src/lib/types/tool.ts)**: Shared TypeScript contracts (`AIProvider`, `AIModel`, `ToolSource`, `ToolStatus`, `ToolConnectionField`, `ToolConnectionSchema`, `ToolConnection`, `ToolIntegration`).

---

### 3.4 Important Implementation Details

- **No token storage by app code**: Credentials for LLM providers and DevOps tools are sent directly to `CloudOps-backend` and never written to `localStorage`, `sessionStorage`, or cookies by custom code. Only Supabase Auth manages its own browser session token.
- **Caching behavior**: `providerCache` and `modelCache` are plain in-memory JS variables with **no expiration timer**. Saving or deleting a model token explicitly clears `modelCache` for that provider; otherwise cached entries persist until the tab reloads.
- **Markdown rendering caveat**: In `src/components/chat/ChatMessage.tsx`, the custom `code` renderer only renders `<CodeBlock>` when `className` matches `/language-([\w-]+)/`. Fenced code blocks without a language identifier render with the inline `<code>` style. Also, `rehype-highlight` is listed in `package.json` but is not passed to `ReactMarkdown`.
- **Reasoning-block stripping**: `cleanModelResponse()` runs both before saving an assistant message and when mapping stored messages for display, removing `<think>...</think>`, `<thinking>...</thinking>`, and any unclosed trailing `<think>`/`<thinking>` blocks.
- **Validation & error handling**:
  - `ToolConnectionDialog.tsx` validates `field.required` non-empty values client-side and surfaces errors inline inside the modal.
  - `ModelConnectionDialog.tsx` disables submit when empty and displays errors from `useModelTokenActions()`.
  - `ChatArea.tsx` displays `handleSendMessage` failures as an inline error card in the chat view while keeping the user's message; model/provider errors are not persisted to chat history.
- **Non-streaming & no abort**: `ChatComposer.tsx` displays a square stop icon while `isGenerating` is true, but the button is disabled and does not abort the pending `fetch`.
- **UI-only file attachments**: `ChatComposer.tsx` accepts image and document files (up to `10`) and shows preview cards, but `handleSubmit()` only sends `{ message, model, provider }`—files are not uploaded or included in the chat request.
- **Legacy/unused files**: `src/components/models/ModelConnectionDialog.tsx`, `src/lib/config/featureFlags.ts` (`USE_DUMMY_DATA = true`), `src/lib/data/dummyChat.ts`, and `src/lib/api/auth.ts` are not wired into the active app.
- **Path alias**: `tsconfig.json` maps `@/*` to `./*`, so imports use `@/src/...` (not `@/...`). Note that `components.json` uses `@/components` / `@/lib` defaults, so new `shadcn` CLI additions should be checked for import path alignment.
- **Double fetch on chat select**: `Sidebar.tsx` invokes `await openChat(chatId)` and then `onChatSelect?.(chatId)`, which triggers `chatState.openChat(chatId)` a second time in `src/app/page.tsx`.
- **Config files**: `next.config.ts` currently exports an empty `NextConfig` object; `eslint.config.mjs` applies `next/core-web-vitals` and `next/typescript`.

---

## 4. Setup and Development

### 4.1 Prerequisites

- **Node.js** 20+ recommended (`@types/node` is `^20`) and **npm**
- A **Supabase project** with Email/Password Auth enabled
- A running **`CloudOps-backend`** instance (and its connected `CloudOps-ai-server`)

### 4.2 Environment Configuration

Copy the example file into `.env.local` (Next.js automatically loads `.env.local`):

```bash
cp .env.example .env.local
```

| Variable | Purpose | Required | Example / Notes |
| --- | --- | --- | --- |
| `NEXT_PUBLIC_API_BASE_URL` | Base URL of `CloudOps-backend` (no trailing slash) | Recommended | `http://localhost:8080` *(fallback in `src/lib/api/client.ts`)* |
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase project URL | Yes | `https://<project-ref>.supabase.co` |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Supabase public anon/publishable client key | Yes | `<supabase-publishable-key>` *(safe for client bundle; never put service-role key here)* |

Because all variables are prefixed with `NEXT_PUBLIC_`, Next.js inlines them into the browser bundle at build/dev time. Restart the dev server after changing `.env.local`.

### 4.3 Installation and Startup

Commands verified from `package.json`:

```bash
# Install dependencies
npm install

# Start development server (http://localhost:3000)
npm run dev

# Run ESLint checks
npm run lint

# Build for production
npm run build

# Start compiled production server
npm start
```

No automated test suite or `test` script is currently configured.

### 4.4 Service Dependencies

For the full workspace to function locally:

1. **Supabase Auth**: Must be reachable for `/login`, `AuthGuard`, and issuing the JWT sent to the backend.
2. **`CloudOps-backend`**: Must be running at `NEXT_PUBLIC_API_BASE_URL` with its `FRONTEND_URL` matching the frontend origin (e.g., `http://localhost:3000`) for CORS.
3. **`CloudOps-ai-server`**: Must be reachable from `CloudOps-backend` for provider listing, model discovery, chat generation, chat titles, and embeddings.
4. **LLM Provider Key**: Users must configure at least one provider API key (or public HTTPS Ollama URL) inside the Model Selector before sending messages. *(Note: `CloudOps-backend` also requires a configured **Gemini** API key when saving chat messages to generate embeddings.)*

### 4.5 Development and Troubleshooting

| Issue | Likely Cause & Fix |
| --- | --- |
| Redirected continuously to `/login` or blank spinner | Verify `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` in `.env.local` and confirm Email/Password auth is enabled in Supabase. |
| Browser console CORS errors on API calls | Ensure `CloudOps-backend`'s `FRONTEND_URL` matches the exact origin serving the frontend (e.g., `http://localhost:3000`). |
| Send button stays disabled | The composer requires a non-empty message, a configured/selected model, and no active request. Configure a provider in the Model Selector dropdown. |
| Provider suddenly shows **Not configured** | `ModelSelector.tsx` detected an invalid/unauthorized API key error from `GET /api/models/:provider`. Open **Manage API key** and save a valid key. |
| Saving a message fails silently in the UI | Open browser DevTools → Console/Network. `ChatArea.tsx` logs errors to `console.error`; a `500` on `POST /api/chats/:chatId/messages` usually means the backend requires a Gemini API key for embeddings. |
| Stale model list after backend changes | `modelCache` has no TTL in the browser. Hard-refresh the page or update/re-save the provider key to invalidate it. |
| Imports fail after adding a `shadcn` component | Check that generated imports use `@/src/...` (matching `tsconfig.json`'s `"@/*": ["./*"]`). |
