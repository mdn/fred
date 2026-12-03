import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { render } from "@lit-labs/ssr";
import { collectResultSync } from "@lit-labs/ssr/lib/render-result.js";
import { svg } from "lit";

import { addAttrs } from "../../../../components/curriculum/add-attrs.js";

describe("addAttrs", () => {
  it("adds attributes to the root `<svg>` element", () => {
    const icon = svg`<svg viewBox="0 0 1 1"><path d="M0"/></svg>`;

    assert.match(
      collectResultSync(render(addAttrs(icon, { role: "none", class: "x" }))),
      /<svg viewBox="0 0 1 1" role="none" class="x"><path d="M0"\/><\/svg>/,
    );
  });

  it("does not mutate the original template", () => {
    const icon = svg`<svg viewBox="0 0 1 1"></svg>`;
    const { strings } = icon;

    addAttrs(icon, { class: "x" });

    assert.equal(icon.strings, strings);
    assert.deepEqual([...icon.strings], ['<svg viewBox="0 0 1 1"></svg>']);
  });

  it("renders identically when called repeatedly", () => {
    const icon = svg`<svg viewBox="0 0 1 1"></svg>`;

    assert.equal(
      collectResultSync(render(addAttrs(icon, { class: "x" }))),
      collectResultSync(render(addAttrs(icon, { class: "x" }))),
    );
  });

  describe("inserts values literally", () => {
    const cases = [
      { name: "`$&`", value: "Cost $& more", expected: "Cost $&amp; more" },
      { name: "`$'`", value: "a $' b", expected: "a $' b" },
      { name: "`$1`", value: "$1", expected: "$1" },
    ];

    for (const { name, value, expected } of cases) {
      it(name, () => {
        const icon = svg`<svg viewBox="0 0 1 1"></svg>`;
        const out = collectResultSync(
          render(addAttrs(icon, { "data-x": value })),
        );

        assert.ok(
          out.includes(`<svg viewBox="0 0 1 1" data-x="${expected}"></svg>`),
          out,
        );
      });
    }
  });

  describe('escapes `&` and `"` in values', () => {
    const cases = [
      { name: "quote", value: 'a"b', expected: 'data-x="a&quot;b"' },
      { name: "ampersand", value: "a&b", expected: 'data-x="a&amp;b"' },
      { name: "entity", value: "&quot;", expected: 'data-x="&amp;quot;"' },
    ];

    for (const { name, value, expected } of cases) {
      it(name, () => {
        const icon = svg`<svg viewBox="0 0 1 1"></svg>`;
        const out = collectResultSync(
          render(addAttrs(icon, { "data-x": value })),
        );

        assert.ok(
          out.includes(`<svg viewBox="0 0 1 1" ${expected}></svg>`),
          out,
        );
      });
    }
  });
});
