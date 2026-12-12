"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/hooks/useAuth";

export default function HomePage() {
  const { user, loading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (loading) return;
    if (user) {
      router.replace("/hosted-zones");
    } else {
      router.replace("/login");
    }
  }, [user, loading, router]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#f2f3f3] dark:bg-[#0f1b2a]">
      <div className="flex flex-col items-center gap-3 text-sm text-[#414d5c] dark:text-[#d1d5db]">
        <div className="h-7 w-7 animate-spin rounded-full border-2 border-[#0972d3] border-t-transparent" />
        <span>Loading AWS Route 53 Console...</span>
      </div>
    </div>
  );
}
