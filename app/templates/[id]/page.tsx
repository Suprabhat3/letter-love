"use client";

import { useState, useEffect, useRef, use } from "react";
import dynamic from "next/dynamic";
import { useSearchParams } from "next/navigation";
import { motion } from "motion/react";
import Link from "next/link";
import { getTemplateById } from "@/lib/templates";
import { getCard, getOwnPhotos } from "@/lib/supabase";
import { createCard, updateCard } from "@/lib/cards-client";
import { useAuth } from "@/lib/auth-context";
import type { SharedCard } from "@/lib/types";
import { FONTS, FontId, getFontClasses } from "@/lib/fonts";
import {
  CardStyle,
  readCardContent,
  readCardStyle,
  writeCardData,
} from "@/lib/cardStyle";
import { track } from "@/lib/analytics";
import { fetchReplyContext } from "@/lib/engagement-client";
import { enhanceField } from "@/lib/ai/browser";
import { TONES, ToneId, defaultToneForTemplate } from "@/lib/tones";
import CardPreview, { demoContent } from "@/components/card/CardPreview";
import MemoryInterview, { type InterviewResult } from "@/components/MemoryInterview";
import ShareModal from "@/components/ShareModal";
import { interviewFor, letterFieldFor } from "@/lib/interview";
import {
  Sparkles,
  ArrowLeft,
  User,
  LayoutGrid,
  Type,
  Wand2,
  Play,
  PenLine,
  ChevronDown,
  RefreshCw,
} from "lucide-react";
import BridgeMaker from "@/components/BridgeMaker";
import { readPath } from "@/lib/bridge";
import StarMaker from "@/components/StarMaker";
import { citySigns } from "@/lib/city";
import PhotoPicker, { photoSlots, usePhotoSlots, type PhotoSlots } from "@/components/PhotoPicker";
import { ROOF_FIELDS, roofMoments } from "@/lib/rooftop";
import { defaultSceneFor, isSceneId, scenesForTemplate, type SceneId } from "@/lib/scenes";

const ScenePlayer = dynamic(() => import("@/components/card/scenes/ScenePlayer"), {
  ssr: false,
  loading: () => <div className="fixed inset-0 z-100 bg-black" />,
});

interface PageProps {
  params: Promise<{ id: string }>;
}

// Bumped from v1: pre-split drafts were a flat object mixing `fontName` into
// the content fields, so an old draft would restore into the wrong shape.
const draftKey = (id: string) => `template-draft-v2-${id}`;

interface Draft {
  content: Record<string, string>;
  font: FontId;
  /** "" is the classic envelope. */
  envelope?: boolean;
  scene?: SceneId | "";
  /** One per photo slot. Uploaded already, so a draft only needs their ids and URLs. */
  photos?: PhotoSlots;
}

function readDraft(id: string): Draft | null {
  if (typeof window === "undefined") return null;
  try {
    const saved = sessionStorage.getItem(draftKey(id));
    if (!saved) return null;
    const parsed = JSON.parse(saved) as Partial<Draft>;
    return {
      envelope: parsed.envelope,
      content: parsed.content ?? {},
      font: parsed.font ?? "default",
      scene: parsed.scene === "" || isSceneId(parsed.scene) ? parsed.scene : undefined,
      photos: Array.isArray(parsed.photos) ? parsed.photos : undefined,
    };
  } catch {
    return null;
  }
}

export default function TemplateEditorPage({ params }: PageProps) {
  const { id } = use(params);
  const paramsQuery = useSearchParams();
  const { user, loading } = useAuth();
  const editId = paramsQuery.get("editId");
  const scope = JSON.stringify([id, editId, paramsQuery.get("replyTo")]);
  const owner = user?.id ?? "guest";
  if (loading) return <p role="status" className="p-12 text-center">Opening your letter…</p>;
  return <EditorLoader key={owner + scope} id={id} editId={editId} scope={scope} owner={owner} />;
}

function EditorLoader({ id, editId, scope, owner }: {
  id: string; editId: string | null; scope: string; owner: string;
}) {
  const [card, setCard] = useState<SharedCard | null>();
  const [photos, setPhotos] = useState<PhotoSlots>([]);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    if (!editId) return;
    let active = true;
    const slots = getTemplateById(id)?.photoSlots ?? 0;
    Promise.all([getCard(editId), slots ? getOwnPhotos(editId) : []]).then(([result, own]) => {
      if (!active) return;
      setPhotos(photoSlots(slots, Array.from({ length: slots }, (_, i) => {
        const photo = own.find(({ slot }) => slot === i);
        return photo && { id: photo.id, url: photo.url, width: photo.width, height: photo.height };
      })));
      setCard(result?.data && result.template_id === id ? result : null);
    }).catch(() => { if (active) setCard(null); });
    return () => { active = false; };
  }, [editId, id, attempt]);

  if (editId && !card) {
    return <main className="ll-workspace min-h-svh px-5 py-24 text-center">
      {card === undefined ? <p role="status">Loading your letter…</p> : <>
        <p role="alert">We couldn’t open this letter. Check your account or try again.</p>
        <button className="ll-btn ll-btn-primary mt-5" onClick={() => {
          setCard(undefined);
          setAttempt(value => value + 1);
        }}>Try again</button>
        <Link className="ml-4 underline" href="/dashboard">My letters</Link>
      </>}
    </main>;
  }
  return <Editor id={id} card={card} savedPhotos={photos} scope={scope} owner={owner} />;
}

function Editor({ id, card, savedPhotos, scope, owner }: {
  id: string; card?: SharedCard | null; savedPhotos: PhotoSlots; scope: string; owner: string;
}) {
  const searchParams = useSearchParams();
  const editId = card?.id;
  const replyTo = searchParams.get("replyTo");
  const { user, loading: authLoading } = useAuth();
  const template = getTemplateById(id);
  const storageId = owner + scope;
  const guestId = "guest" + scope;
  const slotCount = template?.photoSlots ?? 0;
  const [original] = useState<Draft>(() => {
    const photos = photoSlots(slotCount, savedPhotos);
    if (card) {
      const style = readCardStyle(card.data);
      return { content: readCardContent(card.data), font: style.font,
        envelope: style.envelope.enabled, scene: style.scene ?? "", photos };
    }
    return { content: {}, font: "default", envelope: true,
      scene: scenesForTemplate(id).find(option => option.id === searchParams.get("scene"))?.id
        ?? defaultSceneFor(id) ?? "", photos };
  });
  const [{ draft, transferGuest }] = useState(() => {
    const own = readDraft(storageId);
    if (own || !user || editId || !searchParams.has("resume")) {
      return { draft: own, transferGuest: false };
    }
    return { draft: readDraft(guestId), transferGuest: true };
  });
  const [restored, setRestored] = useState(Boolean(draft));
  const [formData, setFormData] = useState((draft ?? original).content);
  const [font, setFont] = useState((draft ?? original).font);
  const [envelope, setEnvelope] = useState(draft?.envelope ?? original.envelope ?? true);
  const [scene, setScene] = useState<SceneId | "">(draft?.scene ?? original.scene ?? "");
  const slots = usePhotoSlots(photoSlots(slotCount, (draft ?? original).photos));
  const { photos } = slots;
  const [invalid, setInvalid] = useState<string[]>([]);
  const lastField = useRef<HTMLElement | null>(null);
  const preview = useRef<HTMLDivElement>(null);
  const form = useRef<HTMLFormElement>(null);
  const returnTo = new URLSearchParams(searchParams.toString());
  returnTo.set("resume", "1");
  returnTo.delete("interview");
  const editorPath = "/templates/" + id + "?" + returnTo.toString();
  const [previewingScene, setPreviewingScene] = useState(false);

  // The tone every AI call uses. It opens on something appropriate to the
  // template — an apology card defaulting to "Romantic" reads as the product
  // not paying attention, and most people never touch the chips.
  const [tone, setTone] = useState<ToneId>(() =>
    defaultToneForTemplate(template?.category),
  );
  // Coming back from /auth mid-interview reopens it, with the answers that
  // were saved before they left.
  const [interviewOpen, setInterviewOpen] = useState(
    () => searchParams.get("interview") === "1",
  );

  // Where a generated letter lands. Every template has one; if one ever
  // doesn't, the AI path simply doesn't render rather than dropping the letter.
  const letterField = template ? letterFieldFor(template) : undefined;

  // AI-first. A new card opens on a choice ("write it for me" / "I'll write
  // it"), not on a wall of empty fields. After the interview, the card is
  // filled and the fields are tucked behind "Edit details"; the preview is
  // what they review. Editing an existing card is always the full form.
  const [modeState, setMode] = useState<"choose" | "ai" | "manual">(() =>
    id === "wish-garden" || editId || !letterField ? "manual" : "choose",
  );
  const [detailsOpen, setDetailsOpen] = useState(false);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isEnhancing, setIsEnhancing] = useState<string | null>(null);
  const [shareModalOpen, setShareModalOpen] = useState(false);
  const [createdCardLink, setCreatedCardLink] = useState("");
  /** Who this letter answers, when arriving from a "Reply with a letter" button. */
  const [replyingTo, setReplyingTo] = useState<string | null>(null);

  useEffect(() => {
    track("editor_start", { template: id });
  }, [id]);

  // A draft belongs to this tab, writer and conversation. Only transfer
  // guest writing when returning from an explicit sign-in in the editor.
  useEffect(() => {
    try {
      const current: Draft = { content: formData, font, envelope, scene, photos };
      if (createdCardLink || JSON.stringify(current) === JSON.stringify(original)) {
        sessionStorage.removeItem(draftKey(storageId));
      } else {
        sessionStorage.setItem(draftKey(storageId), JSON.stringify(current));
      }
      if (transferGuest && draft) sessionStorage.removeItem(draftKey(guestId));
    } catch {
      // Storage may be unavailable in a private browsing session.
    }
  }, [formData, font, envelope, scene, photos, storageId, original, createdCardLink, transferGuest, guestId, draft]);

  // Prefill a reply from the letter it answers.
  //
  // The two names are swapped: the person who wrote to you becomes the
  // recipient, and you become the sender. They are fetched by card id rather
  // than passed in the URL on purpose — a query string carrying names is a
  // link anyone could craft to put arbitrary text into someone's editor, and
  // the route deliberately returns nothing but those two names.
  useEffect(() => {
    if (!replyTo || editId || createdCardLink) return;
    let cancelled = false;

    fetchReplyContext(replyTo).then((context) => {
      if (cancelled || !context) return;
      setReplyingTo(context.replyToSender || null);
      setFormData((prev) => ({
        ...prev,
        // Never clobber something already typed — a restored draft wins.
        recipientName: prev.recipientName?.trim() || context.replyToSender,
        senderName: prev.senderName?.trim() || context.replyToRecipient,
      }));
    });

    return () => {
      cancelled = true;
    };
  }, [replyTo, editId, createdCardLink]);

  // A restored draft (or a loaded card) that already has a letter in it was
  // mid-edit: show the form, not the chooser.
  const hasLetter = Boolean(letterField && formData[letterField]?.trim());
  const mode = modeState === "choose" && (hasLetter || restored) ? "manual" : modeState;

  const handleInputChange = (name: string, value: string) => {
    if (invalid.includes(name)) setInvalid(prev => prev.filter(field => field !== name));
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  /**
   * Everything the interview produced goes onto the card at once: the names
   * from its first screen, the letter, and whichever other fields the AI could
   * fill. In the full form, fields the user already typed are left alone; the
   * letter itself is always replaced, because that is what they asked for.
   */
  const applyInterview = ({ letter, names, fields }: InterviewResult) => {
    if (!letterField) return;
    const keepTyped = mode === "manual";
    setFormData((prev) => {
      const next = { ...prev };
      const put = (key: string, value: string) => {
        if (!value) return;
        const max = template?.fields.find((field) => field.name === key)?.maxLength;
        if (max && value.length > max) return; // would not fit its sign
        if (keepTyped && prev[key]?.trim()) return;
        next[key] = value;
      };
      for (const [key, value] of Object.entries(fields)) put(key, value);
      put("recipientName", names.to);
      put("senderName", names.from);
      next[letterField] = letter;
      return next;
    });
    if (mode === "choose") setMode("ai");
    setDetailsOpen(false);
  };

  const openInterview = () => {
    setInterviewOpen(true);
  };

  const handleAiEnhance = async (fieldName: string, currentValue: string) => {
    if (!currentValue?.trim() || !template) return;

    track("ai_enhance_click", { template: template.id, field: fieldName, tone });
    setIsEnhancing(fieldName);
    setError(null);

    // Only the template *id* is sent. The route looks the name and description
    // up server-side — accepting those as strings let a crafted request rewrite
    // the system prompt.
    const result = await enhanceField({
      prompt: currentValue,
      fieldType: fieldName,
      templateId: template.id,
      tone,
    });
    setIsEnhancing(null);

    if ("error" in result) {
      setError(result.error);
      return;
    }
    handleInputChange(fieldName, result.text);
  };

  if (!template) {
    return (
      <main className="min-h-svh flex items-center justify-center bg-background">
        <div className="text-center">
          <p className="text-6xl mb-4">😕</p>
          <h1 className="text-2xl font-serif font-bold mb-4">
            Template Not Found
          </h1>
          <Link href="/templates" className="btn-primary px-6 py-3 rounded-full">
            Browse Templates
          </Link>
        </div>
      </main>
    );
  }

  const sceneOptions = scenesForTemplate(template.id);

  const questionCount = interviewFor(template.id, template.category).length;

  function showPreview() {
    preview.current?.focus({ preventScroll: true });
    preview.current?.scrollIntoView({ block: "start" });
  }

  const example = mode === "choose";
  const moments = scene === "from-where-i-stood" ? roofMoments(formData, photos.map((photo) => photo?.url)) : undefined;
  const previewContent = example ? demoContent(template) : formData;
  const isGarden = id === "wish-garden";
  const noun = isGarden ? "garden" : "letter";

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    // No login gate here any more. Writing a whole letter and only then being
    // bounced to /auth was the biggest leak in the funnel; the card is created
    // anonymously and the signup ask comes after the share succeeds, when it
    // reads as a benefit rather than a toll.
    const fields = template.fields.filter(field => field.required && !formData[field.name]?.trim());
    const missing = fields.map(field => field.label);
    setInvalid(fields.map(field => field.name));
    if (scene === "between-us" && !readPath(formData.bridgePath)) missing.push("your half of the bridge");
    if (missing.length > 0) {
      // In the AI view the fields are collapsed; open them so the missing
      // one is actually visible.
      if (mode === "ai") setDetailsOpen(true);
      requestAnimationFrame(() => document.getElementById(fields.length ? "field-" + fields[0].name : "editor-error")?.focus());
      setError(`Please fill in: ${missing.join(", ")}`);
      return;
    }

    if (scene && slots.busy) {
      setError("One of your photos is still being added. Wait a moment, then try again.");
      requestAnimationFrame(() => document.getElementById("editor-error")?.focus());
      return;
    }

    setIsSubmitting(true);

    const style: CardStyle = {
      font,
      envelope: { enabled: envelope },
      ...(scene ? { scene } : {}),
    };
    const content = { ...formData };
    if (scene !== "between-us") {
      delete content.bridgePath;
      delete content.bridgeCoat;
    }
    if (scene !== "whole-city") delete content.starPath;
    if (scene !== "from-where-i-stood") for (const field of ROOF_FIELDS) delete content[field];
    // Only the scene shows photos. They are left out of the request when there
    // is nothing to change, so a letter without photos never depends on them.
    const photoIds = photos.map((photo) => (scene && photo ? photo.id : null));
    const before = original.photos?.map((photo) => photo?.id ?? null) ?? [];
    const sendPhotos = JSON.stringify(photoIds) === JSON.stringify(before) ? undefined : photoIds;
    const payload = writeCardData(content, style);

    try {
      let resultId = "";

      if (editId) {
        const result = await updateCard(editId, payload, sendPhotos);
        if ("error" in result) {
          setError(result.error);
          setIsSubmitting(false);
          return;
        }
        resultId = editId;
      } else {
        const result = await createCard(template.id, payload, replyTo, sendPhotos);
        if ("error" in result) {
          setError(result.error);
          setIsSubmitting(false);
          return;
        }
        resultId = result.id;
      }

      track("card_created", { template: template.id, edit: Boolean(editId) });
      setCreatedCardLink(`${window.location.origin}/share/${resultId}`);
      setShareModalOpen(true);
      setIsSubmitting(false);
    } catch {
      setError("Something went wrong. Please try again.");
      setIsSubmitting(false);
    }
  };

  if (createdCardLink) {
    return (
      <main className="ll-workspace grid min-h-svh place-items-center px-5 py-16">
        <div className="w-full max-w-lg text-center">
          <h1 className="font-valty text-4xl sm:text-5xl">Your {noun} is ready</h1>
          <p className="mt-3 mb-6">Share this link with {isGarden ? "your guests" : "the person you wrote to"}.</p>
          <a href={createdCardLink} target="_blank" rel="noopener noreferrer"
            className="block break-all rounded-xl bg-white p-4 text-[#a41f51] underline">{createdCardLink}</a>
          <button type="button" autoFocus className="ll-btn ll-btn-primary mt-5"
            onClick={() => setShareModalOpen(true)}>Share link</button>
          <div className="mt-8 flex flex-wrap justify-center gap-5 text-sm underline underline-offset-4">
            <Link href={user ? "/dashboard" : "/auth?redirect=%2Fdashboard"}>
              {user ? "My letters" : "Sign in to keep this " + noun}
            </Link>
            <Link href="/templates">Browse templates</Link>
          </div>
        </div>
        <ShareModal isOpen={shareModalOpen} onClose={() => setShareModalOpen(false)}
          shareUrl={createdCardLink} garden={isGarden} />
      </main>
    );
  }

  // Shared by manual writing and the AI view’s “Edit details”.
  const fieldsBlock = (
    <>
    {/* Tone applies to both AI paths, so it lives out here rather
        than inside the modal alone. The prompt has always taken a
        tone; until now the UI never varied it. */}
    <div className="mb-6">
      <label className="mb-2 block text-sm font-medium text-foreground/80">
        Writing tone
      </label>
      <div className="flex flex-wrap gap-2">
        {TONES.map((option) => (
          <button
            key={option.id}
            type="button"
            onClick={() => {
              setTone(option.id);
              track("ai_tone_select", { tone: option.id });
            }}
            title={option.hint}
            aria-pressed={tone === option.id}
            className={`rounded-full border px-3 py-1.5 text-sm transition-all ${
              tone === option.id
                ? "border-pink-500 bg-pink-50 font-medium text-pink-700 ring-1 ring-pink-500/20"
                : "border-white/80 bg-white/60 text-foreground/70 hover:border-pink-300"
            }`}
          >
            {option.emoji} {option.label}
          </button>
        ))}
      </div>
    </div>

    <div className="space-y-5">
      {/* The three moments sit with their photos, under the opening. */}
      {template.fields.filter(({ name }) => !(ROOF_FIELDS as readonly string[]).includes(name)).map((field) => (
        <div key={field.name} className="relative group">
          <label htmlFor={"field-" + field.name} className="block text-sm font-medium text-foreground/80 mb-2">
            {field.label}
            {field.required && (
              <span className="text-pink-500 ml-1">*</span>
            )}
          </label>

          {field.type === "textarea" ? (
            <div className="relative">
              <textarea
                id={"field-" + field.name}
                required={field.required}
                aria-invalid={invalid.includes(field.name)}
                aria-describedby={invalid.includes(field.name) ? "editor-error" : undefined}
                placeholder={field.placeholder}
                value={formData[field.name] || ""}
                onChange={(e) =>
                  handleInputChange(field.name, e.target.value)
                }
                className="w-full px-4 py-3 rounded-xl bg-white/60 border border-white/80 focus:outline-none focus:ring-2 focus:ring-pink-300 transition-all resize-none pr-12"
                style={{ minHeight: "120px" }}
              />
              {/* AI Enhance Button */}
              <motion.button
                type="button"
                initial={{ opacity: 0, scale: 0.8 }}
                animate={{
                  opacity: formData[field.name] ? 1 : 0,
                  scale: formData[field.name] ? 1 : 0.8,
                  pointerEvents: formData[field.name]
                    ? "auto"
                    : "none",
                }}
                whileHover={{ scale: 1.1 }}
                whileTap={{ scale: 0.9 }}
                onClick={() =>
                  handleAiEnhance(field.name, formData[field.name])
                }
                disabled={isEnhancing !== null || !formData[field.name]?.trim()}
                className="absolute bottom-3 right-3 p-2 rounded-full bg-white/90 shadow-sm text-pink-500 hover:text-pink-600 hover:shadow-md border border-pink-100 transition-colors z-10 disabled:opacity-60"
                title="Enhance with AI ✨"
              >
                {isEnhancing === field.name ? (
                  <motion.div
                    animate={{ rotate: 360 }}
                    transition={{
                      duration: 1,
                      repeat: Infinity,
                      ease: "linear",
                    }}
                  >
                    ✨
                  </motion.div>
                ) : (
                  <Sparkles size={16} />
                )}
              </motion.button>
            </div>
          ) : (
            <input
              type="text"
              id={"field-" + field.name}
              required={field.required}
              aria-invalid={invalid.includes(field.name)}
              aria-describedby={invalid.includes(field.name) ? "editor-error" : undefined}
              placeholder={field.placeholder}
              maxLength={field.maxLength}
              value={formData[field.name] || ""}
              onChange={(e) =>
                handleInputChange(field.name, e.target.value)
              }
              className="w-full px-5 py-4 rounded-xl bg-white/50 border border-white/60 focus:outline-none focus:ring-4 focus:ring-pink-500/10 focus:border-pink-300 transition-all text-lg placeholder:text-muted-foreground/50 shadow-sm"
            />
          )}
        </div>
      ))}
    </div>
    </>
  );

  return (
    <main className="ll-workspace min-h-svh relative overflow-clip">
      {previewingScene && scene && (
        <ScenePlayer
          key={scene}
          scene={scene}
          to={previewContent.recipientName ?? ""}
          from={previewContent.senderName ?? ""}
          bridge={{ path: formData.bridgePath, coat: formData.bridgeCoat }}
          city={scene === "whole-city" ? { signs: citySigns(previewContent, previewContent.recipientName ?? ""), star: formData.starPath } : undefined}
          moments={moments}
          year={previewContent.years}
          wish={previewContent.wish}
          age={previewContent.age}
          letter={{ message: previewContent.message, extra: scene === "ribbon-bundle" ? previewContent.memory : previewContent.since,
            petName: previewContent.petName, bodyFont: getFontClasses(font).body }}
          seed={`preview-${template.id}`}
          readLabel="Back to editing"
          onDone={() => setPreviewingScene(false)}
        />
      )}

      {letterField && interviewOpen && (
        <MemoryInterview
          onClose={() => setInterviewOpen(false)}
          template={template}
          tone={tone}
          onToneChange={setTone}
          signedIn={Boolean(user)}
          // Resume both the editor draft and the interview after sign-in.
          authHref={`/auth?redirect=${encodeURIComponent(editorPath + "&interview=1")}`}
          initialNames={{
            to: formData.recipientName ?? "",
            from: formData.senderName ?? "",
          }}
          onApply={applyInterview}
        />
      )}

      <div className="relative z-10 container mx-auto px-4 py-6 md:px-6">
        {/* Top Navigation */}
        <motion.div
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          className="mb-5 flex justify-between items-center"
        >
          <Link
            href="/templates"
            className="group flex items-center gap-2 px-4 py-2 md:px-5 md:py-2.5 rounded-full bg-white/40 backdrop-blur-md border border-white/50 shadow-sm hover:bg-white/60 hover:shadow-md transition-all text-foreground/80 font-medium text-sm md:text-base"
          >
            <ArrowLeft
              size={18}
              className="group-hover:-translate-x-1 transition-transform"
            />
            <span className="hidden md:inline">Back to Templates</span>
            <span className="inline md:hidden">Back</span>
          </Link>

          {/* Auth / My Cards */}
          {!authLoading &&
            (user ? (
              <Link
                href="/dashboard"
                className="group flex items-center gap-2 px-4 py-2 md:px-5 md:py-2.5 rounded-full bg-white/40 backdrop-blur-md border border-white/50 shadow-sm hover:bg-white/60 hover:shadow-md transition-all text-foreground/80 font-medium text-sm md:text-base"
              >
                <LayoutGrid size={18} />
                <span>My letters</span>
                <ArrowLeft
                  size={16}
                  className="rotate-180 group-hover:translate-x-1 transition-transform opacity-50 hidden md:block"
                />
              </Link>
            ) : (
              <Link
                href={`/auth?redirect=${encodeURIComponent(editorPath)}`}
                className="flex items-center gap-2 rounded-full px-4 py-2 font-medium text-[#a41f51] hover:bg-white"
              >
                <User size={18} /> Sign in
              </Link>
            ))}
        </motion.div>

        <header className="mx-auto mb-7 max-w-3xl text-center">
          {replyingTo && (
            <p className="mb-4 inline-flex items-center gap-2 rounded-full border border-pink-200 bg-pink-50 px-4 py-1.5 text-sm font-medium text-pink-700">
              💌 Writing back to {replyingTo}
            </p>
          )}
          <h1 className="font-valty text-4xl leading-tight text-balance sm:text-6xl">
            {editId && "Edit "}<span className="text-[#be245a]">{template.name}</span>
          </h1>
          <p className="mx-auto mt-2 max-w-xl text-balance text-[var(--ll-ink-700)]">{template.description}</p>
          {restored && <div className="mt-4 text-sm">
            <span role="status">Draft restored from this tab.</span>{" "}
            <button type="button" className="p-2 font-medium underline" onClick={() => {
              if (!window.confirm("Discard this draft and all your unsaved changes?")) return;
              setRestored(false);
              setFormData(original.content);
              setScene(original.scene ?? "");
              setFont(original.font);
              setEnvelope(original.envelope ?? true);
              setError(null);
              setInvalid([]);
              setMode(editId || isGarden || !letterField ? "manual" : "choose");
            }}>Discard draft</button>
          </div>}
        </header>

        {/* Main content */}
        <div className="grid lg:grid-cols-2 gap-8 max-w-6xl mx-auto">
          <div>
            <form ref={form} noValidate tabIndex={-1} onSubmit={handleSubmit}
              onFocus={e => {
                if (e.target.matches("input,textarea")) lastField.current = e.target;
              }}
              className="rounded-2xl bg-white/80 p-4 sm:p-7">
              <div className="mb-5 flex items-center justify-between gap-2">
                <h2 className="font-valty text-2xl sm:text-3xl">
                  {mode === "choose" ? "How shall we start?" : isGarden ? "Your invitation" : "Your words"}
                </h2>
                <button type="button" className="shrink-0 rounded-full bg-rose-100 px-4 py-3 text-sm font-medium text-[#91204b] lg:hidden"
                  onClick={showPreview}>Preview</button>
              </div>

              {mode === "choose" && letterField && (
                <div className="space-y-3">
                  <button
                    type="button"
                    onClick={openInterview}
                    className="flex w-full items-center gap-4 rounded-2xl border border-pink-200 bg-rose-50 p-5 text-left transition-all hover:border-pink-400 hover:shadow-md"
                  >
                    <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-white text-pink-500 shadow-sm">
                      <Wand2 size={20} />
                    </span>
                    <span>
                      <span className="block text-lg font-semibold text-foreground">
                        Help me write with AI
                      </span>
                      <span className="block text-sm text-muted-foreground">
                        Answer {questionCount} short questions in Hinglish for a first draft.
                      </span>
                      {!user && !authLoading && (
                        <span className="mt-1 block text-xs font-medium text-amber-700">
                          Sign-in required
                        </span>
                      )}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMode("manual");
                      track("editor_manual");
                    }}
                    className="flex w-full items-center gap-4 rounded-2xl border border-rose-200 bg-white p-5 text-left transition-all hover:border-pink-300 hover:bg-white"
                  >
                    <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-white text-foreground/60 shadow-sm">
                      <PenLine size={20} />
                    </span>
                    <span>
                      <span className="block text-lg font-semibold text-foreground">
                        Write it myself
                      </span>
                      <span className="block text-sm text-muted-foreground">
                        {user ? "Start with your own words." : "No sign-in needed."}
                      </span>
                    </span>
                  </button>
                </div>
              )}

              {/* After the interview: the preview is what they review, so the
                  fields stay folded away unless they want to tweak one. */}
              {mode === "ai" && (
                <div>
                  <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4">
                    <p className="font-semibold text-emerald-900">Your draft is ready</p>
                    <p className="mt-1 text-sm text-emerald-800/80">
                      Read the preview and edit any details before sharing.
                    </p>
                    <button
                      type="button"
                      onClick={openInterview}
                      className="mt-3 inline-flex items-center gap-1.5 rounded-full border border-emerald-300 bg-white px-3 py-1.5 text-sm font-medium text-emerald-800 hover:bg-emerald-100"
                    >
                      <RefreshCw size={14} /> Try another draft
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => setDetailsOpen((open) => !open)}
                    aria-expanded={detailsOpen}
                    className="mt-4 flex w-full items-center justify-between rounded-xl border border-white/80 bg-white/60 px-4 py-3 text-sm font-medium text-foreground/80 hover:border-pink-300"
                  >
                    Edit details
                    <ChevronDown
                      size={18}
                      className={`transition-transform ${detailsOpen ? "rotate-180" : ""}`}
                    />
                  </button>
                  {detailsOpen && <div className="mt-5">{fieldsBlock}</div>}
                </div>
              )}

              {mode === "manual" && (
                <>
                  {id !== "wish-garden" && letterField && (
                    <button
                      type="button"
                      onClick={openInterview}
                      className="mb-6 flex w-full items-center gap-3 rounded-2xl border border-pink-200 bg-rose-50 p-4 text-left transition-all hover:border-pink-400 hover:shadow-md"
                    >
                      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white text-pink-500 shadow-sm">
                        <Wand2 size={18} />
                      </span>
                      <span>
                        <span className="block font-semibold text-foreground">
                          Help me write with AI
                        </span>
                        <span className="block text-sm text-muted-foreground">
                          Answer {questionCount} questions in Hinglish. Keep what you’ve written.{!user && " Sign-in required."}
                        </span>
                      </span>
                    </button>
                  )}
                  {fieldsBlock}
                </>
              )}

              {mode !== "choose" && (
                <>
              {(id === "new-year" || id === "from-where-i-stood") && !editId && (
                <Link href="/templates/wish-garden" className="mt-6 block rounded-2xl bg-[#153e40] p-4 text-amber-50">
                  <span className="block font-serif text-xl">Sharing with everyone?</span>
                  <span className="text-sm">Create one garden where each visitor plants a New Year wish →</span>
                </Link>
              )}
              {id === "wish-garden" && (
                <p className="my-5 rounded-xl bg-emerald-50 p-4 text-sm leading-relaxed text-emerald-950">
                  Share one link with everyone. Anyone with it can read your letter and plant a flower.
                  The preview is a practice garden. Your shared garden starts empty.
                </p>
              )}
              {/* Opening experience — only for templates that have scenes. */}
              {sceneOptions.length > 0 && (
                <div className="mt-8">
                  <label className="mb-1 flex items-center gap-2 text-sm font-medium text-foreground/80">
                    <Sparkles size={16} /> How should it open?
                  </label>
                  <p className="mb-3 text-xs text-muted-foreground">
                    A full-screen moment they play through before reading your letter.
                  </p>
                  <div className="grid gap-3 sm:grid-cols-2">
                    {sceneOptions.map((option) => (
                      <button
                        key={option.id}
                        type="button"
                        onClick={() => {
                          setScene(option.id);
                          track("scene_select", { scene: option.id });
                        }}
                        aria-pressed={scene === option.id}
                        className={`flex items-start gap-3 rounded-2xl border p-3.5 text-left transition-[background-color,border-color,box-shadow] duration-200 ${
                          scene === option.id
                            ? option.family !== "diwali"
                              ? "border-rose-500 bg-linear-to-br from-rose-50 to-pink-50 ring-1 ring-rose-500/30 shadow-md"
                              : "border-amber-500 bg-linear-to-br from-amber-50 to-orange-50 ring-1 ring-amber-500/30 shadow-md"
                            : option.family !== "diwali"
                              ? "border-white/80 bg-white/60 hover:border-rose-300 hover:bg-white"
                              : "border-white/80 bg-white/60 hover:border-amber-300 hover:bg-white"
                        }`}
                      >
                        <span className="text-2xl leading-none">{option.emoji}</span>
                        <span>
                          <span className="block text-sm font-semibold text-foreground">
                            {option.name}
                          </span>
                          <span className="mt-0.5 block text-xs leading-snug text-muted-foreground">
                            {option.blurb}
                          </span>
                        </span>
                      </button>
                    ))}
                    <button
                      type="button"
                      onClick={() => setScene("")}
                      aria-pressed={scene === ""}
                      className={`flex items-center gap-3 rounded-2xl border p-3.5 text-left transition-[background-color,border-color] duration-200 sm:col-span-2 ${
                        scene === ""
                          ? "border-pink-500 bg-pink-50 ring-1 ring-pink-500/20"
                          : "border-white/80 bg-white/60 hover:border-pink-300 hover:bg-white"
                      }`}
                    >
                      <span className="text-2xl leading-none">💌</span>
                      <span className="text-sm font-medium text-foreground/80">
                        Classic envelope
                      </span>
                    </button>
                  </div>
                  {scene === "whole-city" && <StarMaker key={String(restored)} value={formData.starPath} change={(v) => handleInputChange("starPath", v)} />}
                  {scene === "from-where-i-stood" && <PhotoPicker slots={slots} lines={formData} onLine={handleInputChange} />}
                  {scene === "between-us" && <BridgeMaker data={formData} change={handleInputChange} />}
                  {scene && (
                    <button
                      type="button"
                      onClick={() => setPreviewingScene(true)}
                      className="mt-3 inline-flex items-center gap-2 rounded-full bg-neutral-950 px-4 py-2 text-sm font-medium text-amber-100 shadow-md transition-transform duration-200 hover:scale-[1.02] active:scale-[0.98]"
                    >
                      <Play size={14} /> Preview the opening
                    </button>
                  )}
                </div>
              )}

              {/* Font Selector */}
              <div className="mt-8">
                <label className="text-sm font-medium text-foreground/80 mb-3 flex items-center gap-2">
                  <Type size={16} /> Choose Font Style
                </label>
                <div className="grid grid-cols-2 xs:grid-cols-3 gap-3">
                  {FONTS.map((option) => (
                    <button
                      key={option.id}
                      type="button"
                      onClick={() => setFont(option.id)}
                      aria-pressed={font === option.id}
                      className={`px-3 py-3 rounded-xl border transition-all text-sm relative overflow-hidden group ${
                        font === option.id
                          ? "bg-pink-50 border-pink-500 text-pink-700 font-medium ring-1 ring-pink-500/20"
                          : "bg-white/60 border-white/80 hover:border-pink-300 hover:bg-white text-foreground/70"
                      }`}
                    >
                      <span
                        className={`block text-xl mb-1 ${option.headerClass}`}
                      >
                        Aa
                      </span>
                      {option.name}
                    </button>
                  ))}
                </div>
              </div>

                </>
              )}

              {error && (
                <motion.p
                  initial={{ opacity: 0, y: -10 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="text-red-800 text-sm mt-4 p-3 bg-red-50 rounded-lg"
                  role="alert" id="editor-error" tabIndex={-1}
                >
                  {error}
                </motion.p>
              )}

              {mode !== "choose" && (
                <div className="mt-6">
                  <button type="button" className="mb-2 w-full py-3 font-medium text-[#a41f51] lg:hidden"
                    onClick={showPreview}>Preview {noun}</button>
                  <button type="submit" disabled={isSubmitting || Boolean(isEnhancing)}
                    className="ll-btn ll-btn-primary w-full disabled:opacity-60">
                    {isSubmitting ? (editId ? "Saving changes…" : "Creating link…")
                      : editId ? "Update " + noun : "Create share link"}
                  </button>
                </div>
              )}
            </form>
          </div>

          <div ref={preview} tabIndex={-1} aria-label="Letter preview" role="region"
            className="scroll-mt-4 self-start lg:sticky lg:top-6">
            <div className="mb-3 flex items-center justify-between gap-3">
              <h2 className="font-valty text-2xl">{example ? "Sample letter" : isGarden ? "Practice garden" : "Live preview"}</h2>
              <button type="button" className="py-3 text-sm font-medium text-[#a41f51] lg:hidden"
                onClick={() => {
                  const target = lastField.current?.isConnected ? lastField.current : form.current;
                  target?.focus({ preventScroll: true });
                  target?.scrollIntoView({ block: target === form.current ? "start" : "center" });
                }}>Back to writing</button>
            </div>
            <div className="relative overflow-hidden rounded-2xl shadow-[var(--ll-shadow-md)]">
              {/* The real renderer, not a look-alike. What you see here is what
                  the recipient gets, minus the envelope and the paced reveal —
                  both would fight typing. */}
              <CardPreview
                scene={scene}
                templateId={template.id}
                content={previewContent}
                font={font}
                variant="panel"
                seed={template.id}
              />

            </div>
          </div>
        </div>
      </div>
    </main>
  );
}
