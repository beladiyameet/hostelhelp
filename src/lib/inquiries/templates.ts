export const MAX_OWNER_TEMPLATES = 10;
export const TEMPLATE_CATEGORIES = [
  "availability",
  "pricing",
  "amenities",
  "visit",
  "location",
  "general",
] as const;

export type TemplateCategory = (typeof TEMPLATE_CATEGORIES)[number];

export const TEMPLATE_CATEGORY_LABELS: Record<TemplateCategory, string> = {
  availability: "Room availability",
  pricing: "Rent & deposit",
  amenities: "Amenities & facilities",
  visit: "Schedule a visit",
  location: "Location & colleges",
  general: "General reply",
};

export interface TemplateValidationInput {
  title: unknown;
  category: unknown;
  body: unknown;
}

export function validateOwnerTemplateInput(
  input: TemplateValidationInput
):
  | { valid: true; title: string; category: TemplateCategory; body: string }
  | { valid: false; message: string } {
  const title = typeof input.title === "string" ? input.title.trim() : "";
  const category = typeof input.category === "string" ? input.category.trim() : "";
  const body = typeof input.body === "string" ? input.body.trim() : "";

  if (title.length < 2 || title.length > 60) {
    return { valid: false, message: "Template title must be between 2 and 60 characters." };
  }
  if (!TEMPLATE_CATEGORIES.includes(category as TemplateCategory)) {
    return { valid: false, message: "Please select a valid template category." };
  }
  if (body.length < 2 || body.length > 2000) {
    return { valid: false, message: "Template body must be between 2 and 2000 characters." };
  }

  return { valid: true, title, category: category as TemplateCategory, body };
}
