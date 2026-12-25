import type { Metadata } from "next";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import LetterEditor from "@/components/editor/LetterEditor";
import JsonLd from "@/components/seo/JsonLd";
import TemplateGuide from "@/components/templates/TemplateGuide";
import { SITE_URL, templateMeta } from "@/lib/seo";
import { getTemplateById, templates } from "@/lib/templates";

interface PageProps {
  params: Promise<{ id: string }>;
}

export function generateStaticParams() {
  return templates.map(({ id }) => ({ id }));
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { id } = await params;
  const template = getTemplateById(id);
  if (!template) return {};
  return {
    ...templateMeta(template),
    // The editor also answers to ?scene=, ?replyTo= and ?editId=. All of them
    // are this one page.
    alternates: { canonical: `/templates/${id}` },
  };
}

export default async function TemplatePage({ params }: PageProps) {
  const { id } = await params;
  const template = getTemplateById(id);
  if (!template) notFound();

  return (
    <>
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "BreadcrumbList",
          itemListElement: [
            { "@type": "ListItem", position: 1, name: "LetterLove", item: SITE_URL },
            { "@type": "ListItem", position: 2, name: "Templates", item: `${SITE_URL}/templates` },
            { "@type": "ListItem", position: 3, name: template.name, item: `${SITE_URL}/templates/${id}` },
          ],
        }}
      />
      {/* A full screen from the start, so the guide below doesn't show at the
          top and then jump away when the editor arrives. */}
      <div className="ll-workspace peer min-h-svh">
        {/* The editor reads the query string, which a prerendered page does not have. */}
        <Suspense
          fallback={
            <>
              <h1 className="sr-only">{template.name}</h1>
              <p role="status" className="p-12 text-center">Opening your letter…</p>
            </>
          }
        >
          <LetterEditor id={id} />
        </Suspense>
      </div>
      {/* Once the link exists, advice on writing the letter is only in the way. */}
      <div className="peer-has-data-letter-ready:hidden">
        <TemplateGuide template={template} />
      </div>
    </>
  );
}
