/**
 * Optical padding for components with icons (docs/design-system.md, "Optical padding with icons").
 * Lucide icons are drawn on a 24-unit grid with a 2-unit inset, so the drawn shape sits
 * size * 2/24 inside its box. Subtract that on the icon side so the visible gap from the
 * component's edge matches the text side and the icon-less version.
 */
export function iconInset(iconSize: number): number {
  return (iconSize * 2) / 24;
}

export function opticalPadding(basePadding: number, iconSize: number): number {
  return basePadding - iconInset(iconSize);
}

/**
 * Serif optical alignment (docs/design-system.md, "Typography"). Instrument Serif glyphs carry
 * more left side bearing than Inter, so serif lines start 0.045em to the left to share a
 * visual edge with sans text. Use as marginLeft on display, title and wordmark text.
 */
export function serifInset(fontSize: number): number {
  return -0.045 * fontSize;
}
