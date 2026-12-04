/**
 * Back/Next bar shared by the four broadcast wizard steps.
 *
 * - Sticks to the very bottom of the screen: the scroll container (<main> in
 *   dashboard-shell) has py-6 / lg:py-8, and sticky offsets are measured from
 *   inside that padding, so a matching negative bottom (and margin, for the
 *   end of the scroll) pulls the bar flush with the viewport edge.
 * - Full-width white banner: the first box-shadow paints the card colour far
 *   to the left/right, the second adds a soft fade above it; clip-path keeps
 *   both to a band the bar's height (plus the fade). <main> clips overflow, so
 *   the banner spans the content area without covering the sidebar.
 */
export const WIZARD_FOOTER_CLASS =
  'sticky -bottom-6 z-20 -mb-6 mt-6 flex flex-wrap items-center justify-between gap-2 bg-card py-4 ' +
  'shadow-[0_0_0_100vmax_var(--card),0_0_16px_100vmax_rgb(15_23_42/0.08)] ' +
  '[clip-path:inset(-16px_-100vmax_0)] lg:-bottom-8 lg:-mb-8';
