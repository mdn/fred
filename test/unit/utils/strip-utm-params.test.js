import assert from "node:assert/strict";

import { describe, it } from "node:test";

import { stripUtmParams } from "../../../utils/strip-utm-params.js";

const base = "https://developer.mozilla.org/en-US/docs/Web/API/URL";

describe("stripUtmParams", () => {
  const cases = [
    {
      name: "removes Firefox search attribution from the visible URL",
      query: "?utm_medium=firefox-desktop&utm_source=firefox-search",
      expected: "",
    },
    {
      name: "preserves unrelated query parameters and fragments",
      query: "?a=1&utm_source=search&b=2#examples",
      expected: "?a=1&b=2#examples",
    },
    {
      name: "removes repeated and empty UTM parameters",
      query: "?utm_source=a&utm_source=b&utm_campaign=&utm_term#examples",
      expected: "#examples",
    },
    {
      name: "preserves unrelated values, order and encoding",
      query: "?a=hello%20world&b=~&a=two+words&utm_source=x&flag",
      expected: "?a=hello%20world&b=~&a=two+words&flag",
    },
    {
      name: "recognizes encoded UTM parameter names",
      query: "?%75tm_source=search&foo=bar",
      expected: "?foo=bar",
    },
    {
      name: "does not strip UTM strings in values or fragments",
      query: "?q=utm_source&not_utm_source=x#utm_campaign=y",
      expected: "?q=utm_source&not_utm_source=x#utm_campaign=y",
    },
    {
      name: "leaves URLs without a query unchanged",
      query: "#examples",
      expected: "#examples",
    },
    {
      name: "does not treat a literal question mark in a key as a prefix",
      query: "?a=1&?utm_source=x&utm_source=y",
      expected: "?a=1&?utm_source=x",
    },
    {
      name: "leaves an unrelated query untouched",
      query: "?foo=%20&bar=~",
      expected: "?foo=%20&bar=~",
    },
  ];

  for (const { name, query, expected } of cases) {
    it(name, () => {
      assert.equal(stripUtmParams(base + query), base + expected);
    });
  }
});
