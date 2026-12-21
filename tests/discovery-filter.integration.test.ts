// Run against the disposable phase24-search-fixture.sql catalog only.
import { test } from "node:test";
import assert from "node:assert/strict";
import { createClient } from "@supabase/supabase-js";
import { readSearchPage } from "@/lib/discovery/search-read";
import { readMetadata } from "@/lib/discovery/metadata-pages";
import { parseDiscoverySearchParams } from "@/lib/discovery/search-params";

const key = process.env.HH_PHASE24_ANON_KEY;
const stay = (i: number) => "c2400000-0000-4000-8000-" + String(i).padStart(12, "0");
const columns = "id,city_slug,starting_rent_inr,published_at,locality,title,nearby_landmark,gender_policy,property_type";

test("disposable PostgREST discovery boundaries", { skip: !key }, async (t) => {
  const db = createClient("http://127.0.0.1:58321", key!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const slugs = ["air-conditioning", "attached-bathroom"];
  const amenities = await db.from("amenities").select("id,slug").in("slug", slugs);
  assert.equal(amenities.data?.length, 2);
  const catalog = { amenities: amenities.data! };
  async function search(raw: Record<string, string>) {
    const result = await readSearchPage(db, parseDiscoverySearchParams(raw), catalog, columns);
    assert.ok(result);
    return { count: result.count, ids: result.rows.map(row => (row as { id: string }).id) };
  }

  for (const count of [999, 1000, 1001]) {
    await t.test(count + " matching rooms", async () => {
      const maxRent = String(4000 + count - 999);
      const source = await db.from("room_options").select("property_id", { count: "exact" })
        .lte("property_id", stay(1001)).lte("monthly_rent_inr", maxRent).order("property_id");
      assert.equal(source.count, count);
      assert.equal(source.data?.length, Math.min(1000, count));
      const result = await search({ city: "surat", maxRent, page: "84", sort: "rent_asc" });
      assert.equal(result.count, count);
      assert.equal(result.ids.at(-1), stay(count));
    });
  }

  await t.test("split amenity pair, combined eligibility and range recovery", async () => {
    const source = await db.from("property_amenities").select("property_id", { count: "exact" })
      .in("amenity_id", catalog.amenities.map(a => a.id)).order("property_id").order("amenity_id");
    assert.equal(source.count, 1001);
    assert.equal(source.data?.filter(row => row.property_id === stay(1001)).length, 1);
    const query = { city: "surat", roomType: "twin_sharing", minRent: "4002", maxRent: "4002",
      amenities: slugs.join(","), locality: "Adajan", genderPolicy: "co_ed", propertyType: "hostel" };
    const match = { count: 1, ids: [stay(1001)] };
    assert.deepEqual(await search({ amenities: slugs.join(",") }), match);
    assert.deepEqual(await search(query), match);
    assert.deepEqual(await search({ ...query, page: "2" }), { count: 1, ids: [] });
    assert.equal((await search({ ...query, city: "anand" })).count, 0);
  });

  await t.test("same-room bounds, duplicate rooms and unavailable listings", async () => {
    const result = await search({ city: "anand", roomType: "twin_sharing", maxRent: "4000" });
    // The metadata stress property (1008) also has one qualifying base twin.
    assert.deepEqual(result, { count: 2, ids: [stay(1002), stay(1008)] });
    // 1003 has a cheap single and expensive twin. 1004–1007 are non-public.
    const all = await search({ city: "anand", minRent: "0", sort: "rent_asc" });
    assert.deepEqual(all.ids, [stay(1002), stay(1003), stay(1008)]);
  });

  for (const sort of ["newest", "rent_asc", "rent_desc"]) {
    await t.test("equal timestamps and rents: " + sort, async () => {
      const query = { city: "surat", maxRent: "4000", sort };
      const a = await search(query);
      const b = await search({ ...query, page: "2" });
      assert.deepEqual([...a.ids, ...b.ids], Array.from({ length: 24 }, (_, i) => stay(i + 1)));
      assert.deepEqual(await search(query), a);
    });
  }

  await t.test("all three metadata sources continue past the cap", async () => {
    const rooms = await readMetadata(() => db.from("room_options").select("id", { count: "exact" })
      .eq("property_id", stay(1008)).order("id"));
    const images = await readMetadata(() => db.from("property_images").select("id", { count: "exact" })
      .eq("property_id", stay(1008)).order("id"));
    const associations = await readMetadata(() => db.from("property_amenities")
      .select("property_id,amenity_id", { count: "exact" }).lte("property_id", stay(12))
      .order("property_id").order("amenity_id"));
    assert.equal(new Set(rooms.data?.map(r => r.id)).size, 1001);
    assert.equal(new Set(images.data?.map(r => r.id)).size, 1001);
    assert.equal(new Set(associations.data?.map(r => r.property_id + r.amenity_id)).size, 1020);
  });
});
