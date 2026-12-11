import { Task } from "@lit/task";
import { LitElement, html } from "lit";
import { ifDefined } from "lit/directives/if-defined.js";
import { keyed } from "lit/directives/keyed.js";
import { createRef, ref } from "lit/directives/ref.js";

import { L10nMixin } from "../../l10n/mixin.js";
import { ThemeController } from "../color-theme/controller.js";
import {
  PLAYGROUND_BASE_HOST,
  PLAYGROUND_LOCAL,
  PLAYGROUND_PORT,
  PORT,
} from "../env/index.js";
import { compressAndBase64Encode } from "../playground/utils.js";

import styles from "./element.css?lit";

/**
 * @import { RunnerDefaults } from "./types.js"
 * @import { VConsole } from "../play-console/types.js"
 * @import { Ref } from "lit/directives/ref.js";
 */

export class MDNPlayRunner extends L10nMixin(LitElement) {
  static ssr = false;

  static get properties() {
    return {
      code: { type: Object },
      defaults: { type: String },
      srcPrefix: { type: String, attribute: "src-prefix" },
      allow: { type: String },
      sandbox: { type: String },
      permalink: { type: Boolean },
      _src: { state: true },
    };
  }

  static styles = styles;

  constructor() {
    super();
    this.theme = new ThemeController(this);
    /** @type {Record<string, string> | undefined} */
    this.code = undefined;
    /** @type {RunnerDefaults | undefined} */
    this.defaults = undefined;
    /** @type {string | undefined} */
    this.srcPrefix = undefined;
    /** @type {string | undefined} */
    this.allow = undefined;
    /** @type {string | undefined} */
    this.sandbox = undefined;
    /** @type {boolean} */
    this.permalink = false;
    /** @type {string} */
    this._uuid = crypto.randomUUID();
    /** @type {string} */
    this._subdomain = "";
    this._resetReady = () => {
      this.ready = new Promise((resolve) => {
        this._resolveReady = () => resolve(true);
      });
    };
    this._resetReady();
    this._src = "about:blank";
  }

  /** @type {Ref<HTMLIFrameElement>} */
  _iframe = createRef();

  /** @param {MessageEvent} e  */
  _onMessage({ data: { typ, prop, args, uuid }, origin }) {
    if (!uuid) {
      uuid = new URL(origin, "https://example.com").hostname.split(".", 1)[0];
    }
    if (uuid !== this._subdomain) {
      return;
    }
    if (typ === "console") {
      /** @type {VConsole} */
      const detail = { prop, args };
      this.dispatchEvent(
        new CustomEvent("console", { bubbles: true, composed: true, detail }),
      );
    } else if (typ === "ready") {
      this._resolveReady();
    }
  }

  _updateSrc = new Task(this, {
    args: () =>
      /** @type {const} */ ([
        this.code,
        this.defaults,
        this.theme.value,
        this.srcPrefix,
        this.permalink,
      ]),
    task: async ([code, defaults, theme, srcPrefix, permalink], { signal }) => {
      this._resetReady();
      if (code && code.js && code.wat) {
        const watUrl = await compileAndEncodeWatToDataUrl(code.wat);
        code.js = code.js.replace("{%wasm-url%}", watUrl);
      }
      const { state, hash } = await compressAndBase64Encode(
        JSON.stringify({
          html: code?.html || "",
          css: code?.css || "",
          js: code?.js || "",
          defaults: defaults,
          theme: theme,
        }),
      );
      const prefix = (srcPrefix || "").replace(/\/$/, "");
      signal.throwIfAborted();
      const subdomain = permalink ? hash : this._uuid;
      const url = new URL(
        `${prefix}/runner.html`,
        PLAYGROUND_LOCAL
          ? location.origin.replace(PORT.toString(), PLAYGROUND_PORT.toString())
          : `${location.protocol}//${subdomain}.${PLAYGROUND_BASE_HOST}`,
      );
      // pass the uuid for postMessage isolation
      url.searchParams.set("uuid", subdomain);
      url.searchParams.set("state", state);
      if (url.href.length > 8000) {
        console.error(`OH NO! Playground URL is ${url.href.length} bytes`);
        const { state: shimState } = await compressAndBase64Encode(
          JSON.stringify({
            html: "",
            css: "",
            js: `window.addEventListener("message", ({ data }) => {
  if (data.typ === "code") {
    document.getElementById("css-output").textContent = data.code.css;
    document.body.innerHTML = data.code.html;
    const script = document.createElement("script");
    script.textContent = data.code.js;
    document.body.appendChild(script);
  }
});`,
            defaults: defaults,
            theme: theme,
          }),
        );
        url.searchParams.set("state", shimState);
        this.postMessage({
          typ: "code",
          code,
        });
        console.error(`Playground URL is now ${url.href.length} bytes`);
      }
      this._subdomain = subdomain;
      this._src = url.href;
      this.dispatchEvent(
        new CustomEvent("mdn-play-runner-src", {
          bubbles: true,
          composed: true,
          detail: url.href,
        }),
      );
    },
  });

  connectedCallback() {
    super.connectedCallback();
    this._onMessage = this._onMessage.bind(this);
    window.addEventListener("message", this._onMessage);
  }

  /** @param {unknown} message */
  async postMessage(message) {
    await this.ready;
    this._iframe.value?.contentWindow?.postMessage(message, "*");
  }

  render() {
    // use `keyed` to replace the iframe when src updates
    // this ensures we don't add to browser history
    return keyed(
      this._src,
      html`
        <iframe
          ${ref(this._iframe)}
          src=${this._src}
          title=${this.l10n("play-runner-title")`Output`}
          allow=${ifDefined(this.allow)}
          sandbox=${[
            ...new Set([
              "allow-scripts",
              "allow-same-origin",
              "allow-forms",
              ...(this.sandbox?.split(" ") || []),
            ]),
          ].join(" ")}
          aria-live="polite"
        ></iframe>
      `,
    );
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    window.removeEventListener("message", this._onMessage);
  }
}

/**
 * Converts a Uint8Array to a base64 encoded string
 * @param {Uint8Array} bytes - The array of bytes to convert
 * @returns {string} The base64 encoded string representation of the input bytes
 */
function uInt8ArrayToBase64(bytes) {
  const binString = Array.from(bytes, (byte) =>
    String.fromCodePoint(byte),
  ).join("");
  return btoa(binString);
}

/**
 * compiles the wat code to wasm
 * @param {string} wat
 * @returns {Promise<string>} a data-url with the compiled wasm, base64 encoded
 */
async function compileAndEncodeWatToDataUrl(wat) {
  const { default: init, watify } = await import("@mdn/watify");
  await init();
  const binary = watify(wat);
  const b64 = `data:application/wasm;base64,${uInt8ArrayToBase64(binary)}`;
  return b64;
}

customElements.define("mdn-play-runner", MDNPlayRunner);
