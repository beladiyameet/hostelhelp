export interface PublicPropertyImageRow {
  id: string;
  property_id: string;
  caption: string | null;
  alt_text: string | null;
  is_cover: boolean;
  sort_order: number;
}

export interface PublicPropertyGalleryImage {
  id: string;
  caption: string | null;
  altText: string | null;
  isCover: boolean;
  sortOrder: number;
  imageUrl: string;
}

export function groupPublicPropertyImages(
  rows: readonly PublicPropertyImageRow[]
): Map<string, PublicPropertyGalleryImage[]> {
  const grouped = new Map<string, PublicPropertyGalleryImage[]>();
  const seenImageIds = new Set<string>();

  const orderedRows = [...rows].sort(
    (left, right) =>
      Number(right.is_cover) - Number(left.is_cover) ||
      left.sort_order - right.sort_order
  );

  for (const row of orderedRows) {
    const uniqueKey = `${row.property_id}:${row.id}`;
    if (seenImageIds.has(uniqueKey)) continue;
    seenImageIds.add(uniqueKey);

    const images = grouped.get(row.property_id) ?? [];
    images.push({
      id: row.id,
      caption: row.caption,
      altText: row.alt_text ?? row.caption,
      isCover: row.is_cover,
      sortOrder: row.sort_order,
      imageUrl: `/api/property-images/${row.id}`,
    });
    grouped.set(row.property_id, images);
  }

  return grouped;
}
