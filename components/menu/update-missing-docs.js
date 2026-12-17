import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";

import { TABS, TRANSLATED_LOCALES } from "./constants.js";
import { describeError, fetchWithRetry, mapLimit } from "./fetch-with-retry.js";

const CONCURRENCY = 8;

const file = path.join(import.meta.dirname, "missing-docs.json");

// Previous result, used when a URL cannot be checked.
/** @type {Record<string, string[]>} */
const previous = JSON.parse(await readFile(file, "utf8"));

// Locales.
const locales = [...TRANSLATED_LOCALES].toSorted();

// Slugs.
/** @type {string[]} */
const slugs = TABS.flatMap((tab) => {
  const slugs = [];
  if (
    "panelTitle" in tab &&
    "slug" in tab.panelTitle &&
    typeof tab.panelTitle.slug === "string"
  ) {
    slugs.push(tab.panelTitle.slug);
  }

  if ("panelGroups" in tab) {
    for (const group of tab.panelGroups) {
      for (const item of group.items) {
        if ("slug" in item) {
          slugs.push(item.slug);
        }
      }
    }
  }

  return slugs;
}).toSorted();

console.log(`Checking ${slugs.length} slugs in ${locales.length} locales…`);

/** @type {Record<string, string[]>} */
const result = {};
/** @type {string[]} */
const unresolved = [];
for (const locale of locales) {
  console.log(`\n# ${locale}`);
  const missingSlugs = await mapLimit(
    slugs,
    CONCURRENCY,
    /**
     * @param {string} slug
     * @returns {Promise<string[]>}
     */
    async (slug) => {
      const url = `https://developer.mozilla.org/${locale}/docs/${slug}`;

      try {
        const res = await fetchWithRetry(url, { method: "HEAD" });
        process.stdout.write(`.`);

        if (res.status === 200) {
          return [];
        } else if (res.status === 404) {
          return [slug];
        }
        console.log(`\n⚠️ HTTP ${res.status} [${url}]`);
      } catch (error) {
        console.log(`\n🔥 ERROR: ${describeError(error)} [${url}]`);
      }

      // Not conclusive: keep the previous state instead of guessing.
      unresolved.push(url);
      return Array.isArray(previous[locale]) && previous[locale].includes(slug)
        ? [slug]
        : [];
    },
  );

  result[locale] = missingSlugs.flat();
}

if (unresolved.length > 0) {
  console.log(
    `\n\n${unresolved.length} URL(s) could not be checked, kept previous state:`,
  );
  for (const url of unresolved) {
    console.log(`- ${url}`);
  }
}

await writeFile(file, JSON.stringify(result, null, 2) + "\n", "utf8");
