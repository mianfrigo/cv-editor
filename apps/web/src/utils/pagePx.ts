import { PAGE_SIZES, type PageSize } from "@cv/schema";

/** A paper size at 96 dpi. */
export function pagePx(size: PageSize = "a4") {
  const p = PAGE_SIZES[size];
  return { w: Math.round((p.w * 96) / 25.4), h: Math.round((p.h * 96) / 25.4) };
}
