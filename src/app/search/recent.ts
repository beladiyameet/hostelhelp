"use server";
import { getPublicListingSummariesByIds } from "@/lib/discovery/data";
import { ids } from "@/lib/discovery/tools";

export async function validateRecent(values: string[]) {
  const selected = ids(values,6);
  const { listings, hasError } = await getPublicListingSummariesByIds(selected);
  if (hasError) return null;
  return selected.flatMap(id => {
    const stay = listings.find(v => v.id === id);
    return stay ? [{id,title:stay.title,city:stay.cityName}] : [];
  });
}
