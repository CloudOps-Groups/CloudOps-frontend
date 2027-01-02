"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

import { Skeleton } from "@/src/components/ui/skeleton";
import { supabase } from "@/src/lib/supabase/client";

interface AuthGuardProps {
  children: React.ReactNode;
}

export function AuthGuard({
  children,
}: AuthGuardProps) {
  const router = useRouter();

  const [checking, setChecking] = useState(true);
  const [authenticated, setAuthenticated] =
    useState(false);

  useEffect(() => {
    let mounted = true;

    async function checkAuth() {
      const {
        data: { session },
      } = await supabase.auth.getSession();

      if (!mounted) {
        return;
      }

      if (!session) {
        router.replace("/login");
        return;
      }

      setAuthenticated(true);
      setChecking(false);
    }

    checkAuth();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(
      (_event, session) => {
        if (!mounted) {
          return;
        }

        if (!session) {
          router.replace("/login");
          return;
        }

        setAuthenticated(true);
        setChecking(false);
      },
    );

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, [router]);

  if (checking || !authenticated) {
    return (
      <main
        className="flex h-dvh overflow-hidden bg-background"
        aria-busy="true"
        aria-label="Loading CloudOps workspace"
      >
        {/* Sidebar skeleton (desktop) */}
        <aside className="hidden w-72 shrink-0 flex-col border-r bg-background md:flex">
          <div className="flex h-16 items-center gap-2 border-b px-4">
            <Skeleton className="h-9 w-9 rounded-xl" />
            <Skeleton className="h-4 w-28" />
          </div>
          <div className="p-3">
            <Skeleton className="h-9 w-full rounded-lg" />
          </div>
          <div className="flex-1 space-y-2 px-3 pt-2">
            <Skeleton className="mx-2 mb-3 h-3 w-32" />
            {[0, 1, 2, 3, 4].map((index) => (
              <Skeleton key={index} className="h-9 w-full rounded-lg" />
            ))}
          </div>
          <div className="border-t p-3">
            <Skeleton className="h-9 w-full rounded-lg" />
          </div>
        </aside>

        {/* Main area skeleton */}
        <section className="flex min-w-0 flex-1 flex-col">
          {/* Mobile header skeleton */}
          <div className="flex h-14 items-center justify-between border-b px-3 md:hidden">
            <Skeleton className="h-9 w-9 rounded-lg" />
            <Skeleton className="h-4 w-24" />
            <Skeleton className="h-9 w-9 rounded-lg" />
          </div>

          <div className="flex flex-1 flex-col items-center justify-center px-6">
            <Skeleton className="mb-5 h-14 w-14 rounded-2xl" />
            <Skeleton className="h-7 w-52" />
            <Skeleton className="mt-3 h-4 w-72 max-w-full" />
          </div>

          <div className="shrink-0 px-3 pb-4 pt-2 sm:px-6 sm:pb-5">
            <div className="mx-auto w-full max-w-5xl">
              <Skeleton className="h-[104px] w-full rounded-2xl" />
            </div>
          </div>
        </section>
      </main>
    );
  }

  return <>{children}</>;
}