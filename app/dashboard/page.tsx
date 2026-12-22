"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import Collection from "@/components/dashboard/Collection";
import Shell, { CollectionSkeleton } from "@/components/dashboard/Shell";
import { useAuth } from "@/lib/auth-context";

export default function DashboardPage() {
  const router = useRouter();
  const { user, loading } = useAuth();
  useEffect(() => {
    if (!loading && !user) router.replace("/auth");
  }, [user, loading, router]);

  const name = [user?.user_metadata.full_name, user?.user_metadata.name]
    .find(value => typeof value === "string" && value.trim())?.trim();

  return (
    <main className="ll-workspace min-h-dvh font-sans selection:bg-(--ll-rose-300)">
      {loading || !user ? (
        <Shell greeting="Welcome!" search={{ value: "" }}><CollectionSkeleton /></Shell>
      ) : (
        <Collection key={user.id} userId={user.id} name={name} email={user.email} />
      )}
    </main>
  );
}
