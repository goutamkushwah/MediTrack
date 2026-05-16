/** Sample data for demos / walkthroughs — enable with `VITE_DEMO=true` (restart Vite). */
export function isDemoMode() {
  const v = import.meta.env.VITE_DEMO;
  return v === 'true' || v === '1';
}
