// After a push, lope-push-ws warns when the draft is ahead of the published version.
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { publishNote, readPublishedVersion } from "../../tools/lope-push-ws.js";

describe("publishNote", () => {
  it("says nothing when the draft is the published version", () => {
    assert.equal(publishNote(68, 68), null);
  });
  it("names both versions when the draft is ahead", () => {
    assert.equal(publishNote(68, 64), "draft v68, published v64: click Publish on observablehq.com");
  });
  it("reports a never-published notebook", () => {
    assert.equal(publishNote(56, null), "draft v56, published none: click Publish on observablehq.com");
  });
  it("says nothing without a draft version", () => {
    assert.equal(publishNote(null, 64), null);
  });
});

describe("readPublishedVersion (old site)", () => {
  it("reads publish_version from GET /document/<slug>, sending the I/T cookies", async () => {
    const real = globalThis.fetch;
    let seen;
    globalThis.fetch = async (url, init) => {
      seen = { url, init };
      return new Response(JSON.stringify({ version: 68, publish_version: 64 }), { status: 200 });
    };
    try {
      assert.equal(await readPublishedVersion("@u/nb", { I: "i", T: "t" }), 64);
      assert.equal(seen.url, "https://api.observablehq.com/document/@u/nb");
      assert.equal(seen.init.headers.Cookie, "I=i; T=t");
    } finally {
      globalThis.fetch = real;
    }
  });
  it("throws on a non-200 so the caller can print its one-line note", async () => {
    const real = globalThis.fetch;
    globalThis.fetch = async () => new Response("", { status: 404 });
    try {
      await assert.rejects(readPublishedVersion("@u/nb", null), /404/);
    } finally {
      globalThis.fetch = real;
    }
  });
});
