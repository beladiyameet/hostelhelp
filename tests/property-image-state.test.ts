import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  createPropertyImageLoadState,
  reducePropertyImageLoadState,
} from "@/lib/discovery/property-image-state";

describe("property image loading state", () => {
  it("keeps a slow request recoverable and accepts its eventual success", () => {
    const pending = createPropertyImageLoadState("/api/property-images/photo");
    const slow = reducePropertyImageLoadState(pending, {
      type: "slow",
      source: pending.source,
    });

    assert.equal(slow.status, "slow");
    assert.equal(
      reducePropertyImageLoadState(slow, {
        type: "loaded",
        source: slow.source,
      }).status,
      "loaded"
    );
  });

  it("does not let stale errors replace a newer image or a loaded image", () => {
    const current = createPropertyImageLoadState("/api/property-images/current");
    const stale = reducePropertyImageLoadState(current, {
      type: "failed",
      source: "/api/property-images/previous",
    });
    const loaded = reducePropertyImageLoadState(current, {
      type: "loaded",
      source: current.source,
    });

    assert.strictEqual(stale, current);
    assert.strictEqual(
      reducePropertyImageLoadState(loaded, {
        type: "failed",
        source: loaded.source,
      }),
      loaded
    );
  });

  it("allows a late successful load to recover from an error event", () => {
    const failed = reducePropertyImageLoadState(
      createPropertyImageLoadState("/api/property-images/photo"),
      { type: "failed", source: "/api/property-images/photo" }
    );

    assert.equal(failed.status, "failed");
    assert.equal(
      reducePropertyImageLoadState(failed, {
        type: "loaded",
        source: failed.source,
      }).status,
      "loaded"
    );
  });
});
