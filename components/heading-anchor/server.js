import { nothing } from "lit";
import { ifDefined } from "lit/directives/if-defined.js";
import { html as hh, unsafeStatic } from "lit/static-html.js";

import { ServerComponent } from "../server/index.js";

export class HeadingAnchor extends ServerComponent {
  /**
   * @param {number} level
   * @param {string?} id
   * @param {string} title
   * @param {{ html: string, url?: string }[]} [parents] shown before the anchor, since links can't nest
   */
  render(level, id, title, parents = []) {
    if (id && parents.length > 0) {
      return hh`<${unsafeStatic("h" + level)} id=${ifDefined(id)} class="heading">${parents.map(({ html, url }) => hh`<span class="heading-parent">${url ? hh`<a href=${url}>${unsafeStatic(html)}</a>` : unsafeStatic(html)}</span>`)}<a class="heading-anchor" href="#${id}">${unsafeStatic(title)}</a></${unsafeStatic("h" + level)}>`;
    }
    return id
      ? hh`<${unsafeStatic("h" + level)} id=${ifDefined(id)} class="heading"><a class="heading-anchor" href="#${id}">${unsafeStatic(title)}</a></${unsafeStatic("h" + level)}>`
      : nothing;
  }
}
