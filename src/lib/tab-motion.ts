import { create } from 'zustand';

/**
 * Whether the tab pager slides its next jump. Jumps are instant by default; tab bar taps and
 * the gallery button turn sliding on for their one jump (all pages are mounted at launch, so the
 * pages a jump passes are drawn).
 */
export const useTabMotion = create<{ slide: boolean }>()(() => ({ slide: false }));

/**
 * To the gallery (new recipe) with a slide, from any tab: an instant hop to Home if it's further
 * away, then one page to the left, under the same motion as a swipe.
 */
export function goToGallery(router: { navigate: (href: '/' | '/gallery') => void }) {
  router.navigate('/');
  requestAnimationFrame(() => {
    useTabMotion.setState({ slide: true });
    requestAnimationFrame(() => {
      router.navigate('/gallery');
      setTimeout(() => useTabMotion.setState({ slide: false }), 500);
    });
  });
}

/** Runs a tab jump with the slide on, like a swipe, then puts jumps back to instant. */
export function slideTo(go: () => void) {
  useTabMotion.setState({ slide: true });
  requestAnimationFrame(() => {
    go();
    setTimeout(() => useTabMotion.setState({ slide: false }), 600);
  });
}
