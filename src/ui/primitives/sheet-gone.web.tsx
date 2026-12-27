import { useEffect, useEffectEvent, useRef, type ComponentRef } from 'react';
import { View } from 'react-native';

/** In a browser what's in a sheet stays mounted: its `<dialog>` says when it has closed. */
export function Gone({ onGone }: { onGone: () => void }) {
  const inside = useRef<ComponentRef<typeof View>>(null);
  const gone = useEffectEvent(onGone);
  useEffect(() => {
    const dialog = (inside.current as unknown as HTMLElement | null)?.closest('dialog');
    const closed = () => gone();
    dialog?.addEventListener('close', closed);
    return () => dialog?.removeEventListener('close', closed);
  }, []);
  return <View ref={inside} className="hidden" />;
}
