"use client";

import { useEffect, useRef, useState } from "react";
import { LogOut, UserRound } from "lucide-react";
import { useAuth } from "@/lib/auth-context";

export default function ProfileMenu({ name, email }: { name?: string; email?: string }) {
  const { signOut } = useAuth();
  const [open, setOpen] = useState(false);
  const container = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;

    function dismissOutside(event: Event) {
      if (event.target instanceof Node && !container.current?.contains(event.target)) {
        setOpen(false);
      }
    }

    document.addEventListener("pointerdown", dismissOutside);
    document.addEventListener("focusin", dismissOutside);
    return () => {
      document.removeEventListener("pointerdown", dismissOutside);
      document.removeEventListener("focusin", dismissOutside);
    };
  }, [open]);

  return (
    <div ref={container} className="relative" onKeyDown={event => {
      if (open && event.key === "Escape") {
        setOpen(false);
        trigger.current?.focus();
      }
    }}>
      <button
        ref={trigger}
        type="button"
        aria-label="Profile"
        aria-expanded={open}
        aria-controls="dashboard-profile"
        onClick={() => setOpen(value => !value)}
        className="grid size-11 cursor-pointer place-items-center rounded-full bg-(--ll-rose-100) text-[#91204b] transition-colors hover:bg-[#f9d3e0] aria-expanded:bg-[#f9d3e0]"
      >
        <UserRound size={21} strokeWidth={1.8} />
      </button>
      <div
        id="dashboard-profile"
        hidden={!open}
        className="absolute top-full right-0 z-10 mt-3 w-64 max-w-[calc(100vw-4rem)] rounded-2xl bg-white p-2 text-sm shadow-(--ll-shadow-md)"
      >
        <div className="mb-1 border-b border-(--ll-rose-100) px-3 py-3 wrap-anywhere">
          <p className="font-semibold">{name || "My account"}</p>
          {email && <p className="mt-1 text-(--ll-ink-700)">{email}</p>}
        </div>
        <button
          type="button"
          onClick={() => signOut()}
          className="flex h-11 w-full cursor-pointer items-center gap-2 rounded-xl px-3 font-medium text-(--ll-ink-700) transition-colors hover:bg-(--ll-blush-50) hover:text-[#91204b]"
        >
          <LogOut size={16} /> Sign out
        </button>
      </div>
    </div>
  );
}
