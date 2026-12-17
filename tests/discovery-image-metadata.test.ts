import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { groupPublicPropertyImages } from "@/lib/discovery/image-metadata";

describe("public property gallery metadata", () => {
  it("orders the cover first, keeps each photo once, and maps authorized image URLs", () => {
    const images = groupPublicPropertyImages([
      {
        id: "secondary",
        property_id: "property-a",
        caption: "Garden",
        alt_text: null,
        is_cover: false,
        sort_order: 0,
      },
      {
        id: "cover",
        property_id: "property-a",
        caption: "Front entrance",
        alt_text: "Entrance",
        is_cover: true,
        sort_order: 5,
      },
      {
        id: "secondary",
        property_id: "property-a",
        caption: "Garden",
        alt_text: null,
        is_cover: false,
        sort_order: 0,
      },
      {
        id: "other-property-cover",
        property_id: "property-b",
        caption: null,
        alt_text: null,
        is_cover: true,
        sort_order: 0,
      },
    ]);

    assert.deepEqual(
      images.get("property-a")?.map((image) => image.id),
      ["cover", "secondary"]
    );
    assert.equal(images.get("property-a")?.length, 2);
    assert.equal(
      images.get("property-a")?.[0].imageUrl,
      "/api/property-images/cover"
    );
    assert.equal(images.get("property-a")?.[1].altText, "Garden");
    assert.equal(images.get("property-b")?.length, 1);
  });
});
