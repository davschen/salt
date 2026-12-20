import { create } from 'zustand';

/**
 * Whether the tab pager slides its next jump. Jumps are instant by default (an animated jump
 * across several pages left the pages it passed blank on iOS); one page at a time slides fine.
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
