/**
 * Removes UTM query parameters without re-encoding other query parameters.
 *
 * @param {string} href Absolute page URL.
 * @returns {string}
 */
export function stripUtmParams(href) {
  const url = new URL(href);
  const parameters = url.search.slice(1).split("&");
  const remaining = parameters.filter((parameter) => {
    const [name] = new URLSearchParams(`?${parameter}`).keys();
    return !name?.startsWith("utm_");
  });

  if (remaining.length === parameters.length) {
    return href;
  }

  url.search = remaining.join("&");
  return url.href;
}
