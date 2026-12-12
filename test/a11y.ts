import { screen } from '@testing-library/react-native';

type HostNode = {
  type: unknown;
  props: Record<string, unknown>;
  children: (HostNode | string)[];
};

/** Text a screen reader would announce for a node: its label, or the text inside it. */
function spoken(node: HostNode): string {
  if (node.props.accessibilityLabel) return String(node.props.accessibilityLabel);
  return node.children
    .map((child) => (typeof child === 'string' ? child : spoken(child)))
    .join(' ')
    .trim();
}

function walk(node: HostNode, found: HostNode[] = []): HostNode[] {
  if (node.props.accessible === true && node.type !== 'Text') found.push(node);
  node.children.forEach((child) => typeof child !== 'string' && walk(child, found));
  return found;
}

/**
 * Accessibility basics for the screen currently rendered: every focusable element (buttons,
 * links, tabs, checkboxes...) says what it is (a role) and what it does (a label or visible text).
 */
export function expectAccessiblePressables() {
  const root = screen.root as unknown as HostNode;
  const focusable = walk(root);
  expect(focusable.length).toBeGreaterThan(0);
  const missing = focusable
    .filter((node) => !(node.props.accessibilityRole ?? node.props.role) || !spoken(node))
    .map(
      (node) =>
        `${String(node.type)} role=${String(node.props.accessibilityRole ?? '')} "${spoken(node)}"`,
    );
  expect(missing).toEqual([]);
}
