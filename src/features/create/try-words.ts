import { usePendingUploads } from '@/data';
import { SAMPLE_RECIPES } from '@/data/sample';

import { useDraft } from './draft-store';

// Only on this branch: every state of a weak connection in turn, 14 seconds each.
const STATES = ['slow', 'stalled', 'stopped', 'full'] as const;
setInterval(() => {
  const is = STATES[Math.floor(Date.now() / 14000) % STATES.length];
  const line = { is, sent: 40, total: 100 };
  const failed = is === 'stopped' || is === 'full';
  if (usePendingUploads.getState().byRecipe.x?.line.is !== is)
    usePendingUploads.setState({
      byRecipe: {
        x: { recipe: { ...SAMPLE_RECIPES[0], id: 'x' }, progress: 0.4, failed, line, retry: () => {} },
      },
    });
  const d = useDraft.getState();
  const auto = failed ? 'failed' : 'working';
  if (d.clip && (d.line.is !== is || d.auto !== auto)) useDraft.setState({ line, auto });
}, 300);
