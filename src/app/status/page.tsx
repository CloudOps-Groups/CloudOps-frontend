"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  Activity,
  ArrowLeft,
  CheckCircle2,
  Clock,
  Gauge,
  RefreshCw,
  XCircle,
} from "lucide-react";

import { Button } from "@/src/components/ui/button";
import { ThemeToggle } from "@/src/components/theme/ThemeToggle";

const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_BASE_URL || "http://localhost:8080";

const REFRESH_INTERVAL_MS = 30_000;

const SERVICE_LABELS: Record<string, string> = {
  "ai-server": "AI Server",
  backend: "Backend API",
  frontend: "Frontend",
};

interface StatusHistoryItem {
  status: string;
  httpStatus: number;
  latencyMs: number;
  checkedAt: string;
}

interface ServiceStatus {
  service: string;
  status: string;
  httpStatus: number;
  latencyMs: number;
  checkedAt: string | null;
  uptime24h: number | null;
  avgLatencyMs: number | null;
  history: StatusHistoryItem[];
}

interface StatusResponse {
  status: string;
  checkedAt: string;
  services: ServiceStatus[];
}

function formatTime(value: string | null) {
  if (!value) return "Never";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return value;

  return date.toLocaleString();
}

function ServiceCard({ service }: { service: ServiceStatus }) {
  const isUp = service.status === "up";
  const isDown = service.status === "down";
  const label = SERVICE_LABELS[service.service] ?? service.service;

  return (
    <div className="rounded-xl border bg-background p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-sm font-semibold">{label}</p>
          <p className="mt-0.5 text-xs text-muted-foreground">
            {service.service}
          </p>
        </div>

        <span
          className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium ${
            isUp
              ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
              : isDown
                ? "bg-destructive/10 text-destructive"
                : "bg-muted text-muted-foreground"
          }`}
        >
          {isUp ? (
            <CheckCircle2 className="h-3.5 w-3.5" />
          ) : isDown ? (
            <XCircle className="h-3.5 w-3.5" />
          ) : (
            <Clock className="h-3.5 w-3.5" />
          )}
          {isUp ? "Operational" : isDown ? "Down" : "Unknown"}
        </span>
      </div>

      <dl className="mt-5 grid grid-cols-2 gap-4 text-sm">
        <div>
          <dt className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <Clock className="h-3.5 w-3.5" />
            Latency
          </dt>
          <dd className="mt-1 font-medium">
            {service.checkedAt ? `${service.latencyMs} ms` : "—"}
          </dd>
        </div>

        <div>
          <dt className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <Gauge className="h-3.5 w-3.5" />
            Avg latency
          </dt>
          <dd className="mt-1 font-medium">
            {service.avgLatencyMs !== null
              ? `${service.avgLatencyMs} ms`
              : "—"}
          </dd>
        </div>

        <div>
          <dt className="text-xs text-muted-foreground">24h uptime</dt>
          <dd className="mt-1 font-medium">
            {service.uptime24h !== null
              ? `${service.uptime24h}%`
              : "—"}
          </dd>
        </div>

        <div>
          <dt className="text-xs text-muted-foreground">HTTP status</dt>
          <dd className="mt-1 font-medium">
            {service.checkedAt ? service.httpStatus : "—"}
          </dd>
        </div>
      </dl>

      <div className="mt-5">
        <p className="text-xs text-muted-foreground">
          Recent checks
        </p>

        {service.history.length === 0 ? (
          <p className="mt-2 text-xs text-muted-foreground">
            No checks recorded yet.
          </p>
        ) : (
          <div className="mt-2 flex h-8 items-end gap-0.5">
            {service.history.map((check, index) => (
              <div
                key={`${check.checkedAt}-${index}`}
                title={`${check.status} · ${check.latencyMs} ms · ${formatTime(
                  check.checkedAt,
                )}`}
                className={`min-w-[3px] flex-1 rounded-sm ${
                  check.status === "up"
                    ? "h-full bg-emerald-500"
                    : check.status === "down"
                      ? "h-1/2 bg-destructive"
                      : "h-1/3 bg-muted-foreground/40"
                }`}
              />
            ))}
          </div>
        )}
      </div>

      <p className="mt-4 text-[11px] text-muted-foreground">
        Last checked: {formatTime(service.checkedAt)}
      </p>
    </div>
  );
}

export default function StatusPage() {
  const [data, setData] = useState<StatusResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const loadStatus = useCallback(async (manual = false) => {
    if (manual) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }

    try {
      const response = await fetch(`${API_BASE_URL}/api/status`, {
        cache: "no-store",
      });

      if (!response.ok) {
        throw new Error(`Request failed with status ${response.status}`);
      }

      const payload = (await response.json()) as StatusResponse;

      setData(payload);
      setError(null);
    } catch (err) {
      console.error("Failed to load status:", err);
      setError(
        err instanceof Error
          ? err.message
          : "Failed to load service status",
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadStatus();

    const interval = window.setInterval(() => {
      loadStatus();
    }, REFRESH_INTERVAL_MS);

    return () => window.clearInterval(interval);
  }, [loadStatus]);

  const services = data?.services ?? [];
  const hasServices = services.length > 0;
  const allUp =
    hasServices && services.every((service) => service.status === "up");
  const anyDown = services.some((service) => service.status === "down");

  return (
    <main className="min-h-screen bg-background">
      <header className="border-b">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between px-6">
          <Link href="/" className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl border">
              <Activity className="h-5 w-5" />
            </div>
            <span className="text-sm font-semibold tracking-tight">
              CloudOps AI
            </span>
          </Link>

          <div className="flex items-center gap-2">
            <Link
              href="/login"
              className="inline-flex items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground"
            >
              <ArrowLeft className="h-4 w-4" />
              Back
            </Link>
            <ThemeToggle />
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-5xl px-6 py-10">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight">
              System status
            </h1>
            <p className="mt-1 text-sm text-muted-foreground">
              Live health of the CloudOps services, refreshed every 30
              seconds.
            </p>
          </div>

          <Button
            variant="outline"
            size="sm"
            className="gap-2"
            onClick={() => loadStatus(true)}
            disabled={refreshing || loading}
          >
            <RefreshCw
              className={`h-4 w-4 ${refreshing ? "animate-spin" : ""}`}
            />
            Refresh
          </Button>
        </div>

        <div className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-xl border p-4">
          <div className="flex items-center gap-2.5">
            <span
              className={`h-2.5 w-2.5 rounded-full ${
                allUp
                  ? "bg-emerald-500"
                  : anyDown
                    ? "bg-destructive"
                    : "bg-muted-foreground/50"
              }`}
            />
            <span className="text-sm font-medium">
              {loading && !data
                ? "Loading status..."
                : error && !data
                  ? "Unable to load status"
                  : allUp
                    ? "All systems operational"
                    : anyDown
                      ? "Some systems are down"
                      : "Awaiting health checks"}
            </span>
          </div>

          <span className="text-xs text-muted-foreground">
            Last updated: {formatTime(data?.checkedAt ?? null)}
          </span>
        </div>

        {error && (
          <div className="mt-4 rounded-xl border border-destructive/40 bg-destructive/5 p-4 text-sm text-destructive">
            {error}
          </div>
        )}

        {loading && !data ? (
          <div className="mt-6 grid gap-4 md:grid-cols-3">
            {[0, 1, 2].map((item) => (
              <div
                key={item}
                className="h-64 animate-pulse rounded-xl border bg-muted/30"
              />
            ))}
          </div>
        ) : hasServices ? (
          <div className="mt-6 grid gap-4 md:grid-cols-3">
            {services.map((service) => (
              <ServiceCard key={service.service} service={service} />
            ))}
          </div>
        ) : (
          <div className="mt-6 rounded-xl border p-8 text-center text-sm text-muted-foreground">
            No health checks have been recorded yet. The scheduled job
            runs every 10 minutes.
          </div>
        )}
      </div>
    </main>
  );
}
