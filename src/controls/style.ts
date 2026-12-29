import type { CSSProperties } from "react";

/** Hands numbers to the stylesheet as CSS variables. React sets them through the page's own objects, so the security policy (no inline styles) allows it. */
export const vars = (values: Record<`--${string}`, string | number>) => values as CSSProperties;
