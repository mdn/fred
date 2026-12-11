import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { describe, it } from "node:test";

import { render } from "@lit-labs/ssr";
import { html, nothing } from "lit";

import Button from "../../../components/button/pure.js";

const hooks = registerHooks({
  load(url, context, nextLoad) {
    if (url.endsWith("/components/button/element.css?lit")) {
      return {
        format: "module",
        source: "export default undefined;",
        shortCircuit: true,
      };
    }
    return nextLoad(url, context);
  },
});
await import("../../../components/button/element.js");
hooks.deregister();

/** @param {Parameters<typeof Button>[0][]} buttons */
function renderButtons(buttons) {
  return [...render(html`${buttons.map((options) => Button(options))}`)].join(
    "",
  );
}

describe("Button labels", () => {
  for (const { name, href } of [
    { name: "buttons", href: undefined },
    { name: "links", href: "/docs/" },
  ]) {
    for (const iconOnly of [false, true]) {
      it(`renders repeated string labels deterministically for ${name}, iconOnly=${iconOnly}`, () => {
        const buttons = Array.from({ length: 2 }, () => ({
          label: "Read more",
          href,
          iconOnly,
        }));
        const output = renderButtons(buttons);
        assert.equal(output, renderButtons(buttons));
        assert.doesNotMatch(output, /\sid=|aria-labelledby=/);
        assert.equal(
          output.match(/aria-label="Read more"/g)?.length ?? 0,
          iconOnly ? 2 : 0,
        );
      });

      it(`keeps distinct template labels associated with their ${name}, iconOnly=${iconOnly}`, () => {
        const output = renderButtons([
          // @ts-expect-error untyped callers fall back to a random ID
          { label: html`First`, href, iconOnly },
          // @ts-expect-error
          { label: html`Second`, href, iconOnly },
        ]);
        const ids = [...output.matchAll(/\sid="([^"]+)"/g)].map(
          (match) => match[1],
        );
        const references = [
          ...output.matchAll(/aria-labelledby="([^"]+)"/g),
        ].map((match) => match[1]);
        assert.equal(ids.length, 2);
        assert.equal(new Set(ids).size, 2);
        assert.deepEqual(references, ids);
        assert.doesNotMatch(output, /aria-label=/);
        assert.match(output, /First/);
        assert.match(output, /Second/);
      });

      it(`uses an explicit label ID for template labels in ${name}, iconOnly=${iconOnly}`, () => {
        const output = renderButtons([
          { label: html`First`, labelId: "custom-label", href, iconOnly },
        ]);
        assert.equal(output.match(/\sid="custom-label"/g)?.length, 1);
        assert.equal(
          output.match(/aria-labelledby="custom-label"/g)?.length,
          1,
        );
      });

      it(`preserves deterministic slotted labels for shadow-root ${name}, iconOnly=${iconOnly}`, () => {
        const template = html`<mdn-button
            href=${href ?? nothing}
            ?icon-only=${iconOnly}
            >First</mdn-button
          ><mdn-button href=${href ?? nothing} ?icon-only=${iconOnly}
            >Second</mdn-button
          >`;
        const output = [...render(template)].join("");
        assert.equal(output, [...render(template)].join(""));
        assert.equal(output.match(/shadowrootmode="open"/g)?.length, 2);
        assert.equal(output.match(/id="label"/g)?.length, 2);
        assert.equal(output.match(/aria-labelledby="label"/g)?.length, 2);
        assert.match(output, /<slot><\/slot>/);
        assert.doesNotMatch(output, /aria-label=/);
        assert.equal(
          output.match(/<a\s+class="button"/g)?.length ?? 0,
          href ? 2 : 0,
        );
        assert.equal(
          output.match(/<button\s+class="button"/g)?.length ?? 0,
          href ? 0 : 2,
        );
        assert.equal(
          output.match(/id="label"\s+class="label"\s+hidden/g)?.length ?? 0,
          iconOnly ? 2 : 0,
        );
      });
    }
  }

  it("ignores the label ID for string labels", () => {
    const output = renderButtons([
      { label: "Read more", labelId: "custom-label" },
    ]);
    assert.doesNotMatch(output, /\sid=|aria-labelledby=/);
  });

  it("hides the icon from the accessibility tree", () => {
    const output = renderButtons([
      { label: "Read more", icon: html`<svg></svg>` },
    ]);
    assert.match(output, /class="icon"[^>]*aria-hidden="true"/);
  });
});

describe("Button description", () => {
  for (const { name, template, tag, expected } of [
    {
      name: "describes a button",
      template: html`<mdn-button description="Hint">Label</mdn-button>`,
      tag: "button",
      expected: "Hint",
    },
    {
      name: "describes a link",
      template: html`<mdn-button href="/docs/" description="Hint"
        >Label</mdn-button
      >`,
      tag: "a",
      expected: "Hint",
    },
    {
      name: "omits the description when unset",
      template: html`<mdn-button>Label</mdn-button>`,
      tag: "button",
      expected: undefined,
    },
    {
      name: "prefers the disabled reason on a disabled button",
      template: html`<mdn-button
        disabled
        disabled-reason="Reason"
        description="Hint"
        >Label</mdn-button
      >`,
      tag: "button",
      expected: "Reason",
    },
    {
      name: "keeps the description on an enabled button with a disabled reason",
      template: html`<mdn-button disabled-reason="Reason" description="Hint"
        >Label</mdn-button
      >`,
      tag: "button",
      expected: "Hint",
    },
  ]) {
    it(name, () => {
      const output = [...render(template)].join("");
      const control = output.match(
        new RegExp(String.raw`<${tag}\s+class="button"[^>]*>`),
      )?.[0];
      assert.ok(control, `renders an inner <${tag}>`);
      for (const attribute of ["title", "aria-description"]) {
        assert.equal(
          control.match(new RegExp(String.raw`\s${attribute}="([^"]*)"`))?.[1],
          expected,
          attribute,
        );
      }
    });
  }
});
