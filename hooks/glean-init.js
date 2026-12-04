import Glean from "@mozilla/glean/web";

import {
  GLEAN_CHANNEL,
  GLEAN_DEBUG,
  GLEAN_ENABLED,
} from "../components/env/index.js";
import { ViewedObserver } from "../components/viewed-controller/viewed-observer.js";
import { gleanClick } from "../utils/glean.js";
import { stripUtmParams } from "../utils/strip-utm-params.js";
import { userIsOptedOut } from "../utils/telemetry-opt-out.js";

const GLEAN_APP_ID = "mdn-fred";

const uploadEnabled = !userIsOptedOut() && GLEAN_ENABLED;

if (GLEAN_DEBUG) {
  Glean.setDebugViewTag("mdn-dev");
  Glean.setLogPings(true);
}

Glean.initialize(GLEAN_APP_ID, uploadEnabled, {
  enableAutoPageLoadEvents: true,
  enableAutoElementClickEvents: true,
  channel: GLEAN_CHANNEL,
});

// Glean captures the original page URL during initialization.
// Later event pings can be associated with that page load via glean.page_id.
const originalUrl = globalThis.location.href;
const cleanUrl = stripUtmParams(originalUrl);
if (cleanUrl !== originalUrl) {
  globalThis.history.replaceState(globalThis.history.state, "", cleanUrl);
}

// data-glean-toggle-open
document.addEventListener("toggle", (event) => {
  const composedPath = event.composedPath();
  for (const el of composedPath) {
    if (
      el instanceof HTMLElement &&
      typeof el.dataset.gleanToggleOpen === "string" &&
      "open" in el &&
      el.open
    ) {
      gleanClick(el.dataset.gleanToggleOpen);
    }
  }
});

// data-glean-view
for (const element of /** @type {NodeListOf<HTMLElement>} */ (
  document.querySelectorAll("[data-glean-view]")
)) {
  // Excludes shadow DOM, and elements added after page load.
  // For custom elements, use `ViewedController()` instead.
  const gleanId = element.dataset.gleanView;
  if (gleanId) {
    const observer = new ViewedObserver(element, () => {
      gleanClick(gleanId);
      observer.disconnect();
    });
    observer.connect();
  }
}

// data-glean-id
document.addEventListener("click", (event) => {
  const composedPath = event.composedPath();
  const composedTarget = composedPath?.[0];
  if (composedTarget !== event.target && composedTarget instanceof Element) {
    // Workaround for automatic click events in shadow DOM.
    // See: https://bugzil.la/1988206

    // Measure click for all `data-glean-id`s along the path.
    for (const el of composedPath) {
      if (el instanceof HTMLElement && typeof el.dataset.gleanId === "string") {
        gleanClick(el.dataset.gleanId);
      }
    }
  }

  const target = composedTarget ?? event.target;
  if (target instanceof Element) {
    // External link measurement.
    const anchor = target.closest("a");
    if (
      anchor instanceof HTMLAnchorElement &&
      anchor.href &&
      anchor.origin &&
      anchor.origin !== document.location.origin
    ) {
      gleanClick(`external-link: ${anchor.href}`);
    }

    // Sidebar click measurement.
    if (anchor instanceof HTMLAnchorElement && anchor.href) {
      const sidebar = anchor.closest(".left-sidebar");
      if (sidebar) {
        const href = anchor.getAttribute("href") || anchor.href;
        gleanClick(`sidebar_click: sidebar ${href}`);
      }
    }
  }
});
