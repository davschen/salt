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
