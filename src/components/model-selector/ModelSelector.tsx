"use client";

import {
  ArrowLeft,
  Check,
  ChevronDown,
  ChevronRight,
  CircleAlert,
  Cpu,
  KeyRound,
  Loader2,
  Search,
  X,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";

import { Button } from "@/src/components/ui/button";
import {
  BrandIcon,
  hasBrandIcon,
  MonogramAvatar,
} from "@/src/components/ui/monogram-avatar";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/src/components/ui/popover";
import { Skeleton } from "@/src/components/ui/skeleton";
import { cn } from "@/src/lib/utils";

import { useAIModels } from "@/src/lib/hooks/useAIModels";
import { useAIProviders } from "@/src/lib/hooks/useAIProviders";
import { useModelTokens } from "@/src/lib/hooks/useModelTokens";

import { ModelConnectionDialog } from "./ModelConnectionDialog";

import type { AIModel, AIProvider } from "@/src/lib/types/model";

interface ModelSelectorProps {
  value?: AIModel;
  onChange?: (model: AIModel | undefined) => void;
}

export function ModelSelector({ value, onChange }: ModelSelectorProps) {
  const { providers, loading: providersLoading } = useAIProviders();

  const {
    loading: tokensLoading,
    isConfigured,
    refresh: refreshTokens,
  } = useModelTokens();

  const [open, setOpen] = useState(false);
  const [view, setView] = useState<"providers" | "models">("providers");
  const [browsingProvider, setBrowsingProvider] = useState<AIProvider | null>(
    null,
  );
  const [searchQuery, setSearchQuery] = useState("");
  const [lastModelByProvider, setLastModelByProvider] = useState<
    Record<string, string>
  >({});

  const [selectedProviderId, setSelectedProviderId] = useState<
    string | null | undefined
  >(undefined);
  const [connectionProvider, setConnectionProvider] =
    useState<AIProvider | null>(null);
  const [connectionOpen, setConnectionOpen] = useState(false);
  const [invalidProviders, setInvalidProviders] = useState<Set<string>>(
    new Set(),
  );
  const [lastInvalidProviderId, setLastInvalidProviderId] = useState<
    string | null
  >(null);

  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const providerButtonRefs = useRef<Map<string, HTMLButtonElement>>(new Map());
  const lastBrowsedProviderIdRef = useRef<string | null>(null);

  const selectedProvider = useMemo<AIProvider | null>(() => {
    if (providers.length === 0 || tokensLoading || selectedProviderId === null) {
      return null;
    }

    if (selectedProviderId !== undefined) {
      return (
        providers.find((provider) => provider.id === selectedProviderId) ?? null
      );
    }

    return providers.find((provider) => isConfigured(provider.id)) ?? null;
  }, [providers, tokensLoading, selectedProviderId, isConfigured]);

  const isBrowsingModels =
    open && view === "models" && browsingProvider !== null;
  const fetchProvider = isBrowsingModels ? browsingProvider : selectedProvider;

  const selectedProviderConfigured = selectedProvider
    ? isConfigured(selectedProvider.id) &&
      !invalidProviders.has(selectedProvider.id)
    : false;

  const fetchProviderConfigured = fetchProvider
    ? isConfigured(fetchProvider.id) && !invalidProviders.has(fetchProvider.id)
    : false;

  const {
    models,
    loading: modelsLoading,
    error: modelsError,
  } = useAIModels(
    fetchProvider?.id ?? null,
    fetchProviderConfigured && !tokensLoading,
  );

  // Flag invalid API keys during render when model discovery reports auth errors.
  const isInvalidKeyError =
    Boolean(fetchProvider) &&
    fetchProvider?.id !== "ollama" &&
    Boolean(modelsError) &&
    /invalid_api_key|invalid api key|unauthorized|invalid.*key/i.test(
      modelsError ?? "",
    );
  const currentInvalidProviderId = isInvalidKeyError
    ? (fetchProvider?.id ?? null)
    : null;

  if (
    currentInvalidProviderId &&
    currentInvalidProviderId !== lastInvalidProviderId
  ) {
    setLastInvalidProviderId(currentInvalidProviderId);
    setInvalidProviders((current) => {
      if (current.has(currentInvalidProviderId)) {
        return current;
      }
      const next = new Set(current);
      next.add(currentInvalidProviderId);
      return next;
    });
  }

  // Auto-select the first available model for the ACTIVE provider only.
  // Never overwrite `value` when user is peeking at another provider.
  useEffect(() => {
    if (isBrowsingModels && browsingProvider?.id !== selectedProvider?.id) {
      return;
    }

    if (!selectedProvider) {
      return;
    }

    if (!selectedProviderConfigured) {
      if (value) {
        onChange?.(undefined);
      }
      return;
    }

    if (!fetchProvider || fetchProvider.id !== selectedProvider.id) {
      return;
    }

    if (modelsLoading) {
      if (value && value.provider !== selectedProvider.id) {
        onChange?.(undefined);
      }
      return;
    }

    if (modelsError) {
      if (value?.provider === selectedProvider.id) {
        onChange?.(undefined);
      }
      return;
    }

    if (models.length === 0) {
      if (value && value.provider !== selectedProvider.id) {
        onChange?.(undefined);
      }
      return;
    }

    const currentModelIsValid =
      value?.provider === selectedProvider.id &&
      models.some((model) => model.id === value.id);

    if (currentModelIsValid) {
      return;
    }

    const defaultModel = models[0];

    onChange?.({
      id: defaultModel.id,
      name: defaultModel.name,
      provider: selectedProvider.id,
      description: selectedProvider.name,
      local: selectedProvider.id === "ollama",
    });
  }, [
    isBrowsingModels,
    browsingProvider,
    selectedProvider,
    selectedProviderConfigured,
    fetchProvider,
    models,
    modelsLoading,
    modelsError,
    value,
    onChange,
  ]);

  // Auto-focus search input on fine-pointer devices when models list is searchable.
  useEffect(() => {
    if (
      !isBrowsingModels ||
      !fetchProviderConfigured ||
      modelsLoading ||
      models.length <= 6
    ) {
      return;
    }

    if (
      typeof window !== "undefined" &&
      window.matchMedia("(pointer: fine)").matches
    ) {
      searchInputRef.current?.focus();
    }
  }, [isBrowsingModels, fetchProviderConfigured, modelsLoading, models.length]);

  const selectedModel = useMemo(() => {
    if (value && value.provider === selectedProvider?.id) {
      return value;
    }
    return null;
  }, [value, selectedProvider]);

  const filteredModels = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    if (!query) {
      return models;
    }

    return models.filter(
      (model) =>
        model.name.toLowerCase().includes(query) ||
        model.id.toLowerCase().includes(query),
    );
  }, [models, searchQuery]);

  const handleOpenChange = (nextOpen: boolean) => {
    if (nextOpen && !open) {
      setView("providers");
      setBrowsingProvider(null);
      setSearchQuery("");
    }
    setOpen(nextOpen);
  };

  const handleBrowseProvider = (provider: AIProvider) => {
    lastBrowsedProviderIdRef.current = provider.id;
    setBrowsingProvider(provider);
    setSearchQuery("");
    setView("models");
  };

  const handleBackToProviders = () => {
    const providerId =
      browsingProvider?.id ?? lastBrowsedProviderIdRef.current;

    setView("providers");
    setBrowsingProvider(null);
    setSearchQuery("");

    if (providerId) {
      requestAnimationFrame(() => {
        providerButtonRefs.current.get(providerId)?.focus();
      });
    }
  };

  const handleModelSelect = (model: AIModel) => {
    if (!browsingProvider) {
      return;
    }

    setSelectedProviderId(browsingProvider.id);
    setLastModelByProvider((current) => ({
      ...current,
      ...(value ? { [value.provider]: value.name } : {}),
      [browsingProvider.id]: model.name,
    }));

    onChange?.({
      ...model,
      provider: browsingProvider.id,
      description: browsingProvider.name,
      local: browsingProvider.id === "ollama",
    });

    setOpen(false);
  };

  const handleConnectProvider = (provider: AIProvider) => {
    setOpen(false);
    setConnectionProvider(provider);
    setConnectionOpen(true);
  };

  const providerName = selectedProvider?.name ?? "Select provider";

  const triggerLoading =
    providersLoading ||
    tokensLoading ||
    (modelsLoading && fetchProvider?.id === selectedProvider?.id);

  const displayModelName = (() => {
    if (providersLoading || tokensLoading) {
      return "Loading...";
    }

    if (!selectedProvider) {
      return "Select provider";
    }

    if (!selectedProviderConfigured) {
      return "Not configured";
    }

    if (modelsLoading && fetchProvider?.id === selectedProvider.id) {
      return "Loading model...";
    }

    if (modelsError && fetchProvider?.id === selectedProvider.id) {
      return "Not configured";
    }

    return selectedModel?.name ?? "No model";
  })();

  const browsingConfigured = browsingProvider
    ? isConfigured(browsingProvider.id)
    : false;
  const browsingInvalid = browsingProvider
    ? invalidProviders.has(browsingProvider.id)
    : false;
  const browsingReady = browsingConfigured && !browsingInvalid;
  const browsingIsOllama = browsingProvider?.id === "ollama";

  return (
    <>
      <Popover
        open={open}
        onOpenChange={(nextOpen, eventDetails) => {
          if (
            !nextOpen &&
            eventDetails.reason === "escape-key" &&
            view === "models"
          ) {
            eventDetails.cancel();
            handleBackToProviders();
            return;
          }
          handleOpenChange(nextOpen);
        }}
      >
        <PopoverTrigger
          render={
            <Button
              type="button"
              variant="ghost"
              disabled={providersLoading || tokensLoading}
              aria-label={`Model: ${displayModelName}${selectedProvider ? ` (${providerName})` : ""}`}
              className="h-8 min-w-0 max-w-[12.5rem] shrink justify-between gap-1.5 rounded-lg border border-border/60 bg-muted/30 px-2.5 text-xs font-medium text-foreground/90 hover:bg-muted sm:w-auto sm:max-w-64 sm:flex-none sm:justify-start sm:border-0 sm:bg-transparent"
            >
              <span className="flex min-w-0 items-center gap-1.5">
                {triggerLoading ? (
                  <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin text-muted-foreground" />
                ) : selectedProvider &&
                  hasBrandIcon(selectedProvider.id, selectedProvider.name) ? (
                  <BrandIcon
                    id={selectedProvider.id}
                    name={selectedProvider.name}
                    className="h-3.5 w-3.5 text-foreground/85"
                  />
                ) : (
                  <Cpu className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                )}

                <span className="truncate">{displayModelName}</span>

                {selectedProvider && (
                  <span className="hidden shrink-0 text-xs font-normal text-muted-foreground md:inline">
                    · {providerName}
                  </span>
                )}
              </span>

              <ChevronDown className="h-3 w-3 shrink-0 text-muted-foreground" />
            </Button>
          }
        />

        <PopoverContent
          side="top"
          align="end"
          sideOffset={8}
          collisionPadding={12}
          onKeyDown={(event) => {
            if (event.key === "Escape" && view === "models") {
              event.preventDefault();
              event.stopPropagation();
              handleBackToProviders();
            }
          }}
          className="flex max-h-[min(70dvh,28rem)] w-[min(23rem,calc(100vw-1.5rem))] flex-col overflow-hidden rounded-xl bg-popover p-0 text-popover-foreground shadow-lg ring-1 ring-foreground/10"
        >
          {view === "providers" ? (
            <>
              <div className="flex shrink-0 items-center justify-between gap-2 border-b border-border/60 bg-popover px-3.5 py-2.5">
                <span className="text-xs font-semibold text-foreground">
                  AI Providers
                </span>

                <span className="text-[11px] text-muted-foreground tabular-nums">
                  {providers.length} available
                </span>
              </div>

              <div className="flex-1 space-y-0.5 overflow-y-auto p-1.5">
                {providersLoading || tokensLoading ? (
                  <div
                    className="space-y-1 p-1"
                    aria-busy="true"
                    aria-label="Loading providers"
                  >
                    {[0, 1, 2].map((index) => (
                      <div
                        key={index}
                        className="flex items-center gap-3 rounded-lg px-2 py-2.5"
                      >
                        <Skeleton className="h-8 w-8 shrink-0 rounded-lg" />
                        <div className="flex-1 space-y-1.5">
                          <Skeleton className="h-3.5 w-24" />
                          <Skeleton className="h-2.5 w-36" />
                        </div>
                      </div>
                    ))}
                  </div>
                ) : providers.length === 0 ? (
                  <div className="px-3 py-6 text-center text-sm text-muted-foreground">
                    No AI providers available.
                  </div>
                ) : (
                  providers.map((provider) => {
                    const hasCredential = isConfigured(provider.id);
                    const isInvalid = invalidProviders.has(provider.id);
                    const isActive = value?.provider === provider.id;
                    const configured = hasCredential && !isInvalid;
                    const isOllama = provider.id === "ollama";

                    const subtitle = isActive
                      ? value.name
                      : isInvalid
                        ? "API key rejected — update to continue"
                        : configured
                          ? (lastModelByProvider[provider.id] ??
                            (isOllama
                              ? "HTTPS endpoint configured"
                              : "API key configured"))
                          : isOllama
                            ? "Add public HTTPS endpoint"
                            : "Not configured";

                    return (
                      <button
                        key={provider.id}
                        ref={(element) => {
                          if (element) {
                            providerButtonRefs.current.set(
                              provider.id,
                              element,
                            );
                          } else {
                            providerButtonRefs.current.delete(provider.id);
                          }
                        }}
                        type="button"
                        onClick={() => handleBrowseProvider(provider)}
                        className="flex w-full items-center gap-3 rounded-lg px-2.5 py-2.5 text-left transition-colors hover:bg-muted/60 focus-visible:bg-muted/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
                      >
                        <MonogramAvatar
                          id={provider.id}
                          name={provider.name}
                          size="sm"
                        />

                        <div className="min-w-0 flex-1 space-y-0.5">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="text-sm leading-tight font-medium text-foreground">
                              {provider.name}
                            </span>

                            {isActive ? (
                              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-1.5 py-0.5 text-[10px] leading-none font-medium text-emerald-600 dark:text-emerald-400">
                                <span
                                  className="h-1.5 w-1.5 rounded-full bg-emerald-500"
                                  aria-hidden="true"
                                />
                                Active
                              </span>
                            ) : isInvalid ? (
                              <span className="inline-flex items-center gap-1 rounded-full bg-destructive/10 px-1.5 py-0.5 text-[10px] leading-none font-medium text-destructive">
                                <span
                                  className="h-1.5 w-1.5 rounded-full bg-destructive"
                                  aria-hidden="true"
                                />
                                Invalid key
                              </span>
                            ) : configured ? (
                              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-1.5 py-0.5 text-[10px] leading-none font-medium text-emerald-600 dark:text-emerald-400">
                                <span
                                  className="h-1.5 w-1.5 rounded-full bg-emerald-500"
                                  aria-hidden="true"
                                />
                                Configured
                              </span>
                            ) : null}
                          </div>

                          <p
                            className={cn(
                              "truncate text-xs",
                              isInvalid
                                ? "text-destructive/90"
                                : "text-muted-foreground",
                            )}
                          >
                            {subtitle}
                          </p>
                        </div>

                        <div className="flex shrink-0 items-center gap-1.5 text-muted-foreground">
                          {isActive && (
                            <Check className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                          )}
                          <ChevronRight className="h-4 w-4" />
                        </div>
                      </button>
                    );
                  })
                )}
              </div>
            </>
          ) : (
            <>
              <div className="flex shrink-0 items-center gap-2 border-b border-border/60 bg-popover px-2.5 py-2">
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  onClick={handleBackToProviders}
                  aria-label="Back to providers"
                  className="shrink-0"
                >
                  <ArrowLeft className="h-4 w-4" />
                </Button>

                <span className="min-w-0 flex-1 truncate text-xs font-semibold text-foreground">
                  {browsingProvider?.name}
                </span>

                {browsingProvider && (browsingConfigured || browsingInvalid) && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="xs"
                    className="shrink-0 gap-1 text-muted-foreground hover:text-foreground"
                    onClick={() => handleConnectProvider(browsingProvider)}
                  >
                    <KeyRound className="h-3 w-3" />
                    {browsingIsOllama ? "Manage URL" : "Manage key"}
                  </Button>
                )}
              </div>

              {!browsingReady ? (
                <div className="flex flex-col items-center justify-center px-5 py-8 text-center">
                  <div
                    className={cn(
                      "mb-3 flex h-10 w-10 items-center justify-center rounded-xl border",
                      browsingInvalid
                        ? "border-destructive/30 bg-destructive/10 text-destructive"
                        : "border-border/70 bg-muted/50 text-muted-foreground",
                    )}
                  >
                    {browsingInvalid ? (
                      <CircleAlert className="h-5 w-5" />
                    ) : (
                      <KeyRound className="h-5 w-5" />
                    )}
                  </div>

                  <p className="text-sm font-medium text-foreground">
                    {browsingInvalid
                      ? browsingIsOllama
                        ? "Endpoint unreachable"
                        : "API key rejected"
                      : `${browsingProvider?.name} not configured`}
                  </p>

                  <p className="mt-1 max-w-[260px] text-xs leading-5 text-muted-foreground">
                    {browsingInvalid
                      ? browsingIsOllama
                        ? "The stored Ollama URL could not be reached. Update it to browse your models."
                        : `The stored API key for ${browsingProvider?.name} was rejected. Enter a replacement key to continue.`
                      : browsingIsOllama
                        ? "Add your public HTTPS Ollama base URL to discover and select your models."
                        : `Add an API key to discover and use models from ${browsingProvider?.name}.`}
                  </p>

                  {browsingProvider && (
                    <Button
                      type="button"
                      size="sm"
                      className="mt-4"
                      onClick={() => handleConnectProvider(browsingProvider)}
                    >
                      <KeyRound className="h-3.5 w-3.5" />
                      {browsingInvalid
                        ? browsingIsOllama
                          ? "Update Ollama URL"
                          : "Update API key"
                        : browsingIsOllama
                          ? "Add Ollama URL"
                          : "Add API key"}
                    </Button>
                  )}
                </div>
              ) : (
                <>
                  {!modelsLoading && !modelsError && models.length > 6 && (
                    <div className="shrink-0 border-b border-border/60 bg-muted/20 p-2">
                      <div className="relative">
                        <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />

                        <input
                          ref={searchInputRef}
                          type="text"
                          value={searchQuery}
                          onChange={(event) =>
                            setSearchQuery(event.target.value)
                          }
                          placeholder={`Search ${browsingProvider?.name} models...`}
                          aria-label={`Search ${browsingProvider?.name} models`}
                          autoCapitalize="none"
                          autoCorrect="off"
                          spellCheck={false}
                          className="h-8 w-full rounded-lg border border-border/70 bg-background pr-8 pl-8 text-base text-foreground placeholder:text-muted-foreground focus:border-ring focus:ring-2 focus:ring-ring/30 focus:outline-none sm:text-xs"
                        />

                        {searchQuery && (
                          <button
                            type="button"
                            onClick={() => {
                              setSearchQuery("");
                              searchInputRef.current?.focus();
                            }}
                            aria-label="Clear search"
                            className="absolute top-1/2 right-1.5 flex h-5 w-5 -translate-y-1/2 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground"
                          >
                            <X className="h-3 w-3" />
                          </button>
                        )}
                      </div>
                    </div>
                  )}

                  <div className="flex-1 space-y-0.5 overflow-y-auto p-1.5">
                    {modelsLoading ? (
                      <div
                        className="space-y-1 p-1"
                        aria-busy="true"
                        aria-label="Discovering available models"
                      >
                        {[0, 1, 2, 3, 4].map((index) => (
                          <div
                            key={index}
                            className="flex items-center gap-3 rounded-lg px-2.5 py-2"
                          >
                            <div className="flex-1 space-y-1.5">
                              <Skeleton className="h-3.5 w-40" />
                              <Skeleton className="h-2.5 w-24" />
                            </div>
                          </div>
                        ))}
                      </div>
                    ) : modelsError ? (
                      <div className="m-1 rounded-lg border border-destructive/30 bg-destructive/5 p-3.5 text-center">
                        <p className="text-xs leading-5 text-destructive">
                          {modelsError}
                        </p>

                        {browsingProvider && (
                          <Button
                            type="button"
                            variant="outline"
                            size="xs"
                            className="mt-3"
                            onClick={() =>
                              handleConnectProvider(browsingProvider)
                            }
                          >
                            <KeyRound className="h-3 w-3" />
                            {browsingIsOllama ? "Manage URL" : "Manage API key"}
                          </Button>
                        )}
                      </div>
                    ) : models.length === 0 ? (
                      <div className="px-3 py-6 text-center text-xs text-muted-foreground">
                        No models are currently available for this provider.
                      </div>
                    ) : filteredModels.length === 0 ? (
                      <div className="px-3 py-6 text-center text-xs text-muted-foreground">
                        No models match &ldquo;{searchQuery.trim()}&rdquo;.
                      </div>
                    ) : (
                      filteredModels.map((model) => {
                        const isSelected =
                          value?.provider === browsingProvider?.id &&
                          value?.id === model.id;

                        const uiModel: AIModel = {
                          id: model.id,
                          name: model.name,
                          provider: browsingProvider?.id ?? "",
                          description: browsingProvider?.name,
                          local: browsingIsOllama,
                        };

                        return (
                          <button
                            key={model.id}
                            type="button"
                            onClick={() => handleModelSelect(uiModel)}
                            className={cn(
                              "flex w-full items-center gap-3 rounded-lg px-2.5 py-2 text-left transition-colors hover:bg-muted/60 focus-visible:bg-muted/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50",
                              isSelected && "bg-muted/50",
                            )}
                          >
                            <div className="min-w-0 flex-1 space-y-0.5">
                              <div className="truncate text-sm font-medium text-foreground">
                                {model.name}
                              </div>

                              {model.id !== model.name && (
                                <div className="truncate font-mono text-[11px] text-muted-foreground">
                                  {model.id}
                                </div>
                              )}
                            </div>

                            {isSelected && (
                              <Check className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                            )}
                          </button>
                        );
                      })
                    )}
                  </div>
                </>
              )}
            </>
          )}
        </PopoverContent>
      </Popover>

      <ModelConnectionDialog
        provider={connectionProvider}
        configured={
          connectionProvider ? isConfigured(connectionProvider.id) : false
        }
        invalid={
          connectionProvider
            ? invalidProviders.has(connectionProvider.id)
            : false
        }
        open={connectionOpen}
        onOpenChange={setConnectionOpen}
        onChanged={async (action) => {
          await refreshTokens();

          if (!connectionProvider) {
            return;
          }

          setInvalidProviders((current) => {
            const next = new Set(current);
            next.delete(connectionProvider.id);
            return next;
          });
          setLastInvalidProviderId((current) =>
            current === connectionProvider.id ? null : current,
          );

          if (action === "deleted") {
            setLastModelByProvider((current) => {
              const next = { ...current };
              delete next[connectionProvider.id];
              return next;
            });

            if (selectedProvider?.id === connectionProvider.id) {
              setSelectedProviderId(null);
              onChange?.(undefined);
            } else if (value?.provider === connectionProvider.id) {
              onChange?.(undefined);
            }
            return;
          }

          setSelectedProviderId(connectionProvider.id);
          onChange?.(undefined);
        }}
      />
    </>
  );
}
