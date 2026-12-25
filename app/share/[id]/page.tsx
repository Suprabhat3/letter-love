import { Metadata } from "next";
import { cache } from "react";
import { getPublicCard } from "@/lib/cards-server";
import { getTemplateById } from "@/lib/templates";
import WishGarden from "@/components/garden/WishGarden";
import CardView from "@/components/card/CardView";
import { notFound } from "next/navigation";

interface PageProps {
  params: Promise<{ id: string }>;
}

// generateMetadata and the page body both need the card. Without this the same
// row is fetched twice per request.
const loadCard = cache(getPublicCard);

/**
 * Letters are private: whoever has the link can read one, and nobody should
 * find one by searching. next.config.ts sends the same rules as a header, which
 * also covers the preview and story images. Link previews are not affected.
 *
 * `title` is a constant for the same reason. The document title ends up in
 * browser history, synced tabs and any script on the page. The names belong in
 * the openGraph title, which only the app showing the preview reads.
 */
const PRIVATE: Metadata = {
  title: "A Letter for You | LetterLove",
  robots: { index: false, follow: false, noarchive: true, noimageindex: true },
};

export async function generateMetadata({
  params,
}: PageProps): Promise<Metadata> {
  const { id } = await params;
  const card = await loadCard(id);

  if (!card) {
    return {
      ...PRIVATE,
      title: "Letter Not Found | LetterLove",
      description:
        "The letter you are looking for does not exist or has expired.",
    };
  }

  const template = getTemplateById(card.templateId);
  const recipient = card.content.recipientName || "Someone Special";
  const sender = card.content.senderName || "Someone";

  if (card.templateId === "wish-garden") {
    const title = card.content.gardenName || "The Garden of 2027";
    const description = sender + " invites you to plant a wish for the New Year.";
    return {
      ...PRIVATE,
      title: "A New Year Garden | LetterLove",
      description,
      openGraph: { title, description },
      twitter: { card: "summary_large_image", title, description },
    };
  }

  // Deliberately a teaser, never the letter body. The previous version put
  // `message.substring(0, 100)` here, so the WhatsApp link preview spoiled the
  // letter before the recipient ever opened it — which also defeats the whole
  // point of the envelope.
  const teaser = `${sender} wrote something for you. Tap to read it. 💌`;

  return {
    ...PRIVATE,
    description: `Read this beautiful ${template?.name.toLowerCase() || "letter"} sent via LetterLove.`,
    openGraph: {
      title: `💌 A Letter for ${recipient}`,
      description: teaser,
      type: "article",
    },
    twitter: {
      card: "summary_large_image",
      title: `💌 A Letter for ${recipient}`,
      description: teaser,
    },
  };
}

export default async function SharePage({ params }: PageProps) {
  const { id } = await params;

  // Read through the service role: since migration 0002 there is no public
  // SELECT policy on `cards`, so this is the only path a non-owner has to a
  // card — and the only place that decides what a stranger may see.
  const card = await loadCard(id);

  if (!card) {
    return notFound();
  }

  // A card whose template was removed still resolves to a fallback theme, but
  // an unknown template id means a broken or tampered link, not a card.
  if (!getTemplateById(card.templateId)) {
    return notFound();
  }

  if (card.templateId === "wish-garden") {
    return <WishGarden cardId={card.id} content={card.content} font={card.style.font} />;
  }

  return <CardView card={card} />;
}
