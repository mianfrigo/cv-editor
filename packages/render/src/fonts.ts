/**
 * Fonts a CV can use. `google` marks a family loaded from Google Fonts under its label; system stacks have none.
 * The value is the CSS font-family stack stored in the document.
 */
export type CvFont = { label: string; value: string; google?: true };

export const FONTS: CvFont[] = [
  { label: "Inter", value: "Inter, 'Segoe UI', Arial, sans-serif", google: true },
  { label: "Open Sans", value: "'Open Sans', 'Segoe UI', Arial, sans-serif", google: true },
  { label: "Roboto", value: "Roboto, 'Segoe UI', Arial, sans-serif", google: true },
  { label: "Lato", value: "Lato, 'Segoe UI', Arial, sans-serif", google: true },
  { label: "Montserrat", value: "Montserrat, 'Segoe UI', Arial, sans-serif", google: true },
  {
    label: "Source Sans 3",
    value: "'Source Sans 3', 'Segoe UI', Arial, sans-serif",
    google: true,
  },
  {
    label: "Source Serif 4",
    value: "'Source Serif 4', Georgia, serif",
    google: true,
  },
  { label: "Merriweather", value: "Merriweather, Georgia, serif", google: true },
  {
    label: "Playfair Display",
    value: "'Playfair Display', Georgia, serif",
    google: true,
  },
  { label: "Lora", value: "Lora, Georgia, serif", google: true },
  { label: "Poppins", value: "Poppins, 'Segoe UI', Arial, sans-serif", google: true },
  { label: "Segoe UI (system)", value: "'Segoe UI', Helvetica, Arial, sans-serif" },
  { label: "Arial (system)", value: "Arial, Helvetica, sans-serif" },
  { label: "Georgia (system)", value: "Georgia, serif" },
  { label: "Palatino (system)", value: "'Palatino Linotype', Palatino, serif" },
];

/** The Google Fonts stylesheet address for the families these font stacks use (null for system fonts). */
export function fontsHref(values: string[]): string | null {
  const families = [
    ...new Set(FONTS.filter((f) => f.google && values.includes(f.value)).map((f) => f.label)),
  ];
  if (families.length === 0) return null;
  const q = families.map((f) => `family=${f.replaceAll(" ", "+")}:wght@300;400;600;700`).join("&");
  return `https://fonts.googleapis.com/css2?${q}&display=swap`;
}

/** `<link>` tags that load the Google Fonts used by these font stacks (none for system fonts). */
export function fontLinks(values: string[]): string {
  const href = fontsHref(values);
  if (!href) return "";
  return `<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin><link rel="stylesheet" href="${href}">`;
}
