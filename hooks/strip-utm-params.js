// Remove UTM parameters after `Glean.initialize()`, whose `page_load` event records the original URL.
const url = new URL(location.href);
for (const key of new Set(url.searchParams.keys())) {
  if (key.toLowerCase().startsWith("utm_")) {
    url.searchParams.delete(key);
  }
}
if (url.href !== location.href) {
  history.replaceState(history.state, "", url);
}
