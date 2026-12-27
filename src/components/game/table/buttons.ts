const PILL = 'min-h-11 whitespace-nowrap rounded-full border-[3px] px-4 py-1.5 font-serif font-black text-lc-ink shadow-[var(--paper-lift)] transition hover:brightness-105 focus-visible:outline-none focus-visible:ring-4 disabled:cursor-not-allowed disabled:opacity-55 sm:px-5';

// The fallback gold is for panels drawn outside the table theme (the practice tips).
/** Buttons on the felt: gold for the main action, ivory paper for the secondary one. */
export const frameButton = `${PILL} border-lc-ivory bg-[var(--frame2,#e2b04a)] focus-visible:ring-lc-ivory/70`;
export const cancelButton = `${PILL} border-lc-ivory bg-lc-ivory focus-visible:ring-lc-ivory/70`;

/** The same pair on a paper panel (pickers, confirmations, results), where an ivory edge would not show. */
export const panelButton = `${PILL} border-lc-ink bg-[var(--frame2,#e2b04a)] focus-visible:ring-lc-ink/40`;
export const panelCancelButton = `${PILL} border-lc-ink/25 bg-white/70 focus-visible:ring-lc-ink/40`;
