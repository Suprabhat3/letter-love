"use client";

import { useLayoutEffect, useRef, useState } from "react";
import { track } from "@/lib/analytics";
import {
  Facebook,
  Twitter,
  Mail,
  Copy,
  Check,
  Send,
  X,
} from "lucide-react";

function WhatsAppIcon({ className }: { className?: string }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width="24"
      height="24"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
    >
      <path d="M3 21l1.65-3.8a9 9 0 1 1 3.4 2.9L3 21" />
      <path d="M9 10a.5.5 0 0 0 1 0V9a.5.5 0 0 0-1 0v1a5 5 0 0 0 5 5h1a.5.5 0 0 0 0-1h-1a.5.5 0 0 0 0 1" />
    </svg>
  );
}

interface ShareModalProps {
  isOpen: boolean;
  onClose: () => void;
  shareUrl: string;
  garden?: boolean;
}

export default function ShareModal({ isOpen, ...props }: ShareModalProps) {
  return isOpen ? <ShareDialog key={props.shareUrl} {...props} /> : null;
}

function ShareDialog({ onClose, shareUrl, garden }: Omit<ShareModalProps, "isOpen">) {
  const dialog = useRef<HTMLDialogElement>(null);
  const url = useRef<HTMLInputElement>(null);
  const [status, setStatus] = useState<"idle" | "copying" | "copied" | "failed">("idle");

  useLayoutEffect(() => {
    const node = dialog.current!;
    node.showModal();
    return () => node.close();
  }, []);

  const invitation = garden ? "Come plant a wish in my New Year garden 🌱" : "I wrote a letter for you... 💌";
  const shareText = invitation + "\n" + shareUrl;
  const encodedText = encodeURIComponent(shareText);
  const encodedUrl = encodeURIComponent(shareUrl);

  const copyToClipboard = async () => {
    track("share_channel_click", { channel: "copy" });
    setStatus("copying");
    try {
      await navigator.clipboard.writeText(shareUrl);
      setStatus("copied");
    } catch {
      setStatus("failed");
      url.current?.focus();
      url.current?.select();
    }
  };

  const shareLinks = [
    {
      name: "WhatsApp",
      icon: WhatsAppIcon,
      url: `https://wa.me/?text=${encodedText}`,
    },
    {
      name: "Telegram",
      icon: Send,
      url: `https://t.me/share/url?url=${encodedUrl}&text=${encodeURIComponent(
        invitation,
      )}`,
    },
    {
      name: "X (Twitter)",
      icon: Twitter,
      url: `https://x.com/intent/tweet?text=${encodeURIComponent(
        invitation,
      )}&url=${encodedUrl}`,
    },
    {
      name: "Facebook",
      icon: Facebook,
      url: `https://www.facebook.com/sharer/sharer.php?u=${encodedUrl}`,
    },
    {
      name: "Email",
      icon: Mail,
      url: `mailto:?subject=${garden ? "Our%20New%20Year%20garden" : "A%20letter%20for%20you"}&body=${encodedText}`,
    },
  ];

  return (
    <dialog ref={dialog} aria-labelledby="share-title" aria-describedby="share-access"
      className="ll-dialog fixed inset-0 m-auto max-h-[90svh] w-[calc(100%-2rem)] max-w-md overflow-auto rounded-2xl bg-white text-[var(--ll-ink-900)] backdrop:bg-black/50"
      onCancel={e => { e.preventDefault(); onClose(); }}
      onClick={e => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="p-6 sm:p-8">
        <button type="button" aria-label="Close sharing" onClick={onClose}
          className="absolute top-3 right-3 rounded-full p-3 hover:bg-rose-50"><X size={20} /></button>
        <h2 id="share-title" className="font-valty pr-8 text-3xl">
          {garden ? "Share your garden" : "Share your letter"}
        </h2>
        <p id="share-access" className="mt-2 mb-5 text-sm leading-relaxed text-[var(--ll-ink-700)]">
          {garden ? "Anyone with this link can read your letter and plant a wish."
            : "Anyone with this link can read your letter, even if someone forwards it."}
        </p>
        <input ref={url} aria-label="Share link" readOnly value={shareUrl} onFocus={e => e.target.select()}
          className="w-full rounded-xl border border-rose-200 bg-rose-50/50 p-3 text-base" />
        <button type="button" onClick={copyToClipboard} disabled={status === "copying"}
          className="ll-btn ll-btn-primary mt-3 w-full">
          {status === "copied" ? <Check size={18} /> : <Copy size={18} />}
          {status === "copying" ? "Copying…" : "Copy link"}
        </button>
        <p role="status" className="mt-2 min-h-5 text-center text-sm">
          {status === "failed" ? "Couldn’t copy automatically. Use Copy on the selected link."
            : status === "copied" ? "Link copied" : ""}
        </p>
        <div className="mt-3 flex flex-wrap justify-center gap-x-4 gap-y-2 border-t border-rose-100 pt-4">
          {shareLinks.map(({ name, icon: Icon, url }) => (
            <a key={name} href={url} target="_blank" rel="noopener noreferrer"
              onClick={() => track("share_channel_click", { channel: name })}
              className="flex min-h-11 items-center gap-1.5 rounded-lg text-sm font-medium text-[#a41f51] hover:underline">
              <Icon className="size-4" />{name}
            </a>
          ))}
        </div>
      </div>
    </dialog>
  );
}
