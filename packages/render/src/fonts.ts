/**
 * Fonts a CV can use. `google` is the family name to load from Google Fonts; system stacks have none.
 * The value is the CSS font-family stack stored in the document.
 */
export type CvFont = { label: string; value: string; google?: string };

export const FONTS: CvFont[] = [
  { label: "Inter", value: "Inter, 'Segoe UI', Arial, sans-serif", google: "Inter" },
  { label: "Open Sans", value: "'Open Sans', 'Segoe UI', Arial, sans-serif", google: "Open Sans" },
  { label: "Roboto", value: "Roboto, 'Segoe UI', Arial, sans-serif", google: "Roboto" },
  { label: "Lato", value: "Lato, 'Segoe UI', Arial, sans-serif", google: "Lato" },
  { label: "Montserrat", value: "Montserrat, 'Segoe UI', Arial, sans-serif", google: "Montserrat" },
  {
    label: "Source Sans 3",
    value: "'Source Sans 3', 'Segoe UI', Arial, sans-serif",
    google: "Source Sans 3",
  },
  {
    label: "Source Serif 4",
    value: "'Source Serif 4', Georgia, serif",
    google: "Source Serif 4",
  },
  { label: "Merriweather", value: "Merriweather, Georgia, serif", google: "Merriweather" },
  {
    label: "Playfair Display",
    value: "'Playfair Display', Georgia, serif",
    google: "Playfair Display",
  },
  { label: "Lora", value: "Lora, Georgia, serif", google: "Lora" },
  { label: "Segoe UI (system)", value: "'Segoe UI', Helvetica, Arial, sans-serif" },
  { label: "Arial (system)", value: "Arial, Helvetica, sans-serif" },
  { label: "Georgia (system)", value: "Georgia, serif" },
  { label: "Palatino (system)", value: "'Palatino Linotype', Palatino, serif" },
];

/** `<link>` tags that load the Google Fonts used by these font stacks (none for system fonts). */
export function fontLinks(values: string[]): string {
  const families = [
    ...new Set(values.map((v) => FONTS.find((f) => f.value === v)?.google).filter(Boolean)),
  ] as string[];
  if (families.length === 0) return "";
  const q = families.map((f) => `family=${f.replaceAll(" ", "+")}:wght@300;400;600;700`).join("&");
  return `<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin><link rel="stylesheet" href="https://fonts.googleapis.com/css2?${q}&display=swap">`;
}
