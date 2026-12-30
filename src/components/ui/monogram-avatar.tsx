import type { ReactNode } from "react"

import { cn } from "@/src/lib/utils"

interface BrandRender {
  render: (className: string) => ReactNode
}

function solidPath(viewBox: string, d: string): BrandRender {
  return {
    render: (className) => (
      <svg
        viewBox={viewBox}
        fill="currentColor"
        aria-hidden="true"
        className={cn("shrink-0", className)}
      >
        <path d={d} />
      </svg>
    ),
  }
}

/**
 * Monochrome brand marks rendered with `currentColor` so they adapt
 * automatically to light and dark themes. Keys are lowercase provider/tool IDs.
 * Unknown IDs fall back cleanly to the 2-letter monogram badge.
 */
const BRAND_MARKS: Record<string, BrandRender> = {
  github: solidPath(
    "0 0 24 24",
    "M12 .297c-6.63 0-12 5.373-12 12 0 5.303 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577 0-.285-.01-1.04-.015-2.04-3.338.724-4.042-1.61-4.042-1.61C4.422 18.07 3.633 17.7 3.633 17.7c-1.087-.744.084-.729.084-.729 1.205.084 1.838 1.236 1.838 1.236 1.07 1.835 2.809 1.305 3.495.998.108-.776.417-1.305.76-1.605-2.665-.3-5.466-1.332-5.466-5.93 0-1.31.465-2.38 1.235-3.22-.135-.303-.54-1.523.105-3.176 0 0 1.005-.322 3.3 1.23.96-.267 1.98-.399 3-.405 1.02.006 2.04.138 3 .405 2.28-1.552 3.285-1.23 3.285-1.23.645 1.653.24 2.873.12 3.176.765.84 1.23 1.91 1.23 3.22 0 4.61-2.805 5.625-5.475 5.92.42.36.81 1.096.81 2.22 0 1.606-.015 2.896-.015 3.286 0 .315.21.69.825.57C20.565 22.092 24 17.592 24 12.297c0-6.627-5.373-12-12-12"
  ),
  kubernetes: {
    // Mathematically exact 7-fold symmetric heptagon + helm wheel
    render: (className) => (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
        className={cn("shrink-0", className)}
      >
        <path
          d="M12 1.4 20.29 5.39 22.33 14.36 16.6 21.55 7.4 21.55 1.67 14.36 3.71 5.39Z"
          strokeWidth="1.65"
        />
        <circle cx="12" cy="12" r="5.35" strokeWidth="1.5" />
        <circle cx="12" cy="12" r="1.9" fill="currentColor" stroke="none" />
        <g strokeWidth="1.45">
          <line x1="12" y1="9.7" x2="12" y2="3.9" />
          <line x1="13.8" y1="10.57" x2="18.33" y2="6.95" />
          <line x1="14.24" y1="12.51" x2="19.9" y2="13.8" />
          <line x1="13" y1="14.07" x2="15.51" y2="19.3" />
          <line x1="11" y1="14.07" x2="8.49" y2="19.3" />
          <line x1="9.76" y1="12.51" x2="4.1" y2="13.8" />
          <line x1="10.2" y1="10.57" x2="5.67" y2="6.95" />
        </g>
      </svg>
    ),
  },
  jenkins: {
    // Clean minimalist butler hat + collar + bowtie mark
    render: (className) => (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
        className={cn("shrink-0", className)}
      >
        {/* Hat crown & brim */}
        <path d="M7.5 8.2C7.5 5.4 9.5 3.5 12 3.5s4.5 1.9 4.5 4.7" strokeWidth="1.7" />
        <line x1="5" y1="8.2" x2="19" y2="8.2" strokeWidth="1.7" />
        {/* Head */}
        <path
          d="M7.8 9.2c0 3.2 1.9 5.9 4.2 5.9s4.2-2.7 4.2-5.9"
          strokeWidth="1.6"
        />
        {/* Crisp bowtie */}
        <path
          d="M12 18.6 7.4 16.5v4.2l4.6-2.1 4.6 2.1v-4.2l-4.6 2.1Z"
          fill="currentColor"
          stroke="none"
        />
        <circle cx="12" cy="18.6" r="1" fill="currentColor" stroke="none" />
      </svg>
    ),
  },
  ollama: {
    // Minimalist monochrome llama head mascot
    render: (className) => (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
        className={cn("shrink-0", className)}
      >
        {/* Tall rounded ears + head silhouette */}
        <path
          d="M8.1 9.2V4.7c0-1 .7-1.7 1.5-1.7.8 0 1.3.5 1.6 1.5l.6 2.1h.4l.6-2.1c.3-1 .8-1.5 1.6-1.5.8 0 1.5.7 1.5 1.7v4.5c1.7.9 2.7 2.7 2.7 4.8 0 3.6-2.8 6.4-6.6 6.4S5.4 17.6 5.4 14c0-2.1 1-3.9 2.7-4.8Z"
          strokeWidth="1.65"
        />
        {/* Eyes */}
        <circle cx="9.4" cy="12.6" r="0.95" fill="currentColor" stroke="none" />
        <circle cx="14.6" cy="12.6" r="0.95" fill="currentColor" stroke="none" />
        {/* Snout & nose */}
        <ellipse cx="12" cy="15.8" rx="3" ry="2.2" strokeWidth="1.4" />
        <path d="M11 15.2h2l-1 1.1Z" fill="currentColor" stroke="none" />
      </svg>
    ),
  },
  openai: solidPath(
    "0 0 24 24",
    "M22.282 9.821a6 6 0 0 0-.516-4.91a6.05 6.05 0 0 0-6.51-2.9A6.065 6.065 0 0 0 4.981 4.18a6 6 0 0 0-3.998 2.9a6.05 6.05 0 0 0 .743 7.097a5.98 5.98 0 0 0 .51 4.911a6.05 6.05 0 0 0 6.515 2.9A6 6 0 0 0 13.26 24a6.06 6.06 0 0 0 5.772-4.206a6 6 0 0 0 3.997-2.9a6.06 6.06 0 0 0-.747-7.073M13.26 22.43a4.48 4.48 0 0 1-2.876-1.04l.141-.081l4.779-2.758a.8.8 0 0 0 .392-.681v-6.737l2.02 1.168a.07.07 0 0 1 .038.052v5.583a4.504 4.504 0 0 1-4.494 4.494M3.6 18.304a4.47 4.47 0 0 1-.535-3.014l.142.085l4.783 2.759a.77.77 0 0 0 .78 0l5.843-3.369v2.332a.08.08 0 0 1-.033.062L9.74 19.95a4.5 4.5 0 0 1-6.14-1.646M2.34 7.896a4.5 4.5 0 0 1 2.366-1.973V11.6a.77.77 0 0 0 .388.677l5.815 3.354l-2.02 1.168a.08.08 0 0 1-.071 0l-4.83-2.786A4.504 4.504 0 0 1 2.34 7.872zm16.597 3.855l-5.833-3.387L15.119 7.2a.08.08 0 0 1 .071 0l4.83 2.791a4.494 4.494 0 0 1-.676 8.105v-5.678a.79.79 0 0 0-.407-.667m2.01-3.023l-.141-.085l-4.774-2.782a.78.78 0 0 0-.785 0L9.409 9.23V6.897a.07.07 0 0 1 .028-.061l4.83-2.787a4.5 4.5 0 0 1 6.68 4.66zm-12.64 4.135l-2.02-1.164a.08.08 0 0 1-.038-.057V6.075a4.5 4.5 0 0 1 7.375-3.453l-.142.08L8.704 5.46a.8.8 0 0 0-.393.681zm1.097-2.365l2.602-1.5l2.607 1.5v2.999l-2.597 1.5l-2.607-1.5Z"
  ),
  anthropic: solidPath(
    "0 0 24 24",
    "M17.304 3.541h-3.672l6.696 16.918H24Zm-10.608 0L0 20.459h3.744l1.37-3.553h7.005l1.369 3.553h3.744L10.536 3.541Zm-.371 10.223L8.616 7.82l2.291 5.945Z"
  ),
  gemini: solidPath(
    "0 0 24 24",
    "M11.04 19.32Q12 21.51 12 24q0-2.49.93-4.68.96-2.19 2.58-3.81t3.81-2.55Q21.51 12 24 12q-2.49 0-4.68-.93a12.3 12.3 0 0 1-3.81-2.58 12.3 12.3 0 0 1-2.58-3.81Q12 2.49 12 0q0 2.49-.96 4.68-.93 2.19-2.55 3.81a12.3 12.3 0 0 1-3.81 2.58Q2.49 12 0 12q2.49 0 4.68.96 2.19.93 3.81 2.55t2.55 3.81"
  ),
  openrouter: solidPath(
    "0 0 24 24",
    "M16.778 1.844v1.919q-.569-.026-1.138-.032q-.708-.008-1.415.037c-1.93.126-4.023.728-6.149 2.237c-2.911 2.066-2.731 1.95-4.14 2.75c-.396.223-1.342.574-2.185.798c-.841.225-1.753.333-1.751.333v4.229s.768.108 1.61.333c.842.224 1.789.575 2.185.799c1.41.798 1.228.683 4.14 2.75c2.126 1.509 4.22 2.11 6.148 2.236c.88.058 1.716.041 2.555.005v1.918l7.222-4.168l-7.222-4.17v2.176c-.86.038-1.611.065-2.278.021c-1.364-.09-2.417-.357-3.979-1.465c-2.244-1.593-2.866-2.027-3.68-2.508c.889-.518 1.449-.906 3.822-2.59c1.56-1.109 2.614-1.377 3.978-1.466c.667-.044 1.418-.017 2.278.02v2.176L24 6.014Z"
  ),
  groq: solidPath(
    "0 0 24 24",
    "M12.0358 2.0003C8.18281 1.9653 5.03581 5.0003 4.99981 8.7813C4.96481 12.5633 8.05481 15.6533 11.9078 15.6883H14.3278V13.1223H12.0358C9.62881 13.1503 7.65581 11.2563 7.62781 8.8923C7.59881 6.5303 9.52881 4.5943 11.9358 4.5663H12.0358C14.4428 4.5663 16.3938 6.4813 16.4008 8.8443V15.1493C16.4008 17.4913 14.4568 19.3993 12.0778 19.4283C10.9427 19.4203 9.85509 18.9713 9.04481 18.1763L7.19381 19.9943C8.4854 21.2631 10.2184 21.9821 12.0288 22.0003H12.1208C15.9238 21.9443 18.9788 18.9173 18.9998 15.1843V8.6843C18.9068 4.9633 15.8168 2.0003 12.0358 2.0003Z"
  ),
}

const BRAND_ALIASES: Record<string, string> = {
  "google gemini": "gemini",
  "google-gemini": "gemini",
  google: "gemini",
  k8s: "kubernetes",
  "open router": "openrouter",
  "open-router": "openrouter",
  "open ai": "openai",
  "git hub": "github",
}

function resolveBrandMark(id?: string, name?: string): BrandRender | null {
  const candidates = [id, name]
    .filter((value): value is string => Boolean(value?.trim()))
    .map((value) => value.trim().toLowerCase())

  for (const candidate of candidates) {
    if (BRAND_MARKS[candidate]) {
      return BRAND_MARKS[candidate]
    }
    const aliased = BRAND_ALIASES[candidate]
    if (aliased && BRAND_MARKS[aliased]) {
      return BRAND_MARKS[aliased]
    }
  }

  return null
}

export function BrandIcon({
  id,
  name,
  className,
}: {
  id?: string
  name?: string
  className?: string
}) {
  const brand = resolveBrandMark(id, name)
  if (!brand) {
    return null
  }

  return brand.render(className ?? "h-4 w-4")
}

export function hasBrandIcon(id?: string, name?: string): boolean {
  return resolveBrandMark(id, name) !== null
}

export function getMonogram(name: string): string {
  const cleaned = name.trim()
  if (!cleaned) {
    return "?"
  }

  const words = cleaned.split(/[\s\-_/.]+/).filter(Boolean)
  if (words.length >= 2) {
    return (words[0][0] + words[1][0]).toUpperCase()
  }

  const single = words[0]
  const parts = single.split(/(?<=[a-z0-9])(?=[A-Z])/).filter(Boolean)
  if (parts.length >= 2) {
    return (parts[0][0] + parts[1][0]).toUpperCase()
  }

  return single.slice(0, 2).toUpperCase()
}

interface MonogramAvatarProps {
  id?: string
  name: string
  size?: "sm" | "lg"
  className?: string
}

export function MonogramAvatar({
  id,
  name,
  size = "sm",
  className,
}: MonogramAvatarProps) {
  const brand = resolveBrandMark(id, name)

  return (
    <div
      aria-hidden="true"
      className={cn(
        "inline-flex shrink-0 items-center justify-center border border-border/70 bg-muted/50 font-semibold tracking-wide text-foreground/90 select-none",
        size === "lg"
          ? "h-10 w-10 rounded-xl text-xs"
          : "h-8 w-8 rounded-lg text-[11px]",
        className
      )}
    >
      {brand
        ? brand.render(size === "lg" ? "h-5 w-5" : "h-4 w-4")
        : getMonogram(name)}
    </div>
  )
}
