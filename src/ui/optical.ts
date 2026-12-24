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

/**
 * Serif text style: left inset plus room for ascenders. On native, a Text whose lineHeight is
 * smaller than its font size (display 68/62, title 44/42, wordmark 32/30) clips the tops of
 * Instrument Serif's capitals. Padding the top gives the glyphs room inside the Text box, and
 * an equal negative margin keeps the layout exactly where the tight line height puts it.
 *
 * This padding wins from a class: `pt-6` on a display or title `Text` does nothing. Put it on a `View`
 * round it.
 */
export function serifStyle(fontSize: number) {
  const room = Math.ceil(fontSize * 0.25);
  return { marginLeft: serifInset(fontSize), paddingTop: room, marginTop: -room };
}
