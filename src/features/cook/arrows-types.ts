export type ArrowsProps = {
  /** On the first and the last step one of them has nowhere to go. */
  canBack: boolean;
  canForward: boolean;
  onBack: () => void;
  onForward: () => void;
};
/** As high as Close, and each wide enough to tap. */
export const ARROWS = { width: 92, height: 46 };
export const SAYS = { back: 'Previous step', forward: 'Next step, to look' };
