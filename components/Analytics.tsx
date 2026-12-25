import { SAFE_PROPS } from "@/lib/analytics";
import { configureUmami } from "@/lib/umami-config";

const SETTINGS = JSON.stringify([
  "8605b732-710b-4fe0-9820-13125e5e3bc4",
  // Keeps localhost and preview deploys out of production analytics, so funnel
  // numbers reflect real users only.
  "letterlove.fun",
  SAFE_PROPS,
]);

/**
 * Umami, and the filter it has to go through (lib/umami-config.ts).
 *
 * Do not move the website id onto the second tag. It belongs next to the
 * filter: if the first script doesn't run, the second then has nothing to
 * report to and stays silent.
 */
export default function Analytics() {
  return (
    <>
      <script dangerouslySetInnerHTML={{ __html: `(${configureUmami})(...${SETTINGS})` }} />
      <script defer src="https://cloud.umami.is/script.js" />
    </>
  );
}
