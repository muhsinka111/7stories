// Passing a generated prompt from the free generator (or "My prompts") into the studio.
export type Handoff = {
  prompt: string;
  title?: string;
  duration?: number;
  aspect?: string;
  language?: string;
  style?: string;
};
export const HANDOFF_KEY = "7stories.pendingPrompt";
export const GUEST_PROMPTS_KEY = "7stories.guestPrompts";

export function studioUrl(h: Handoff) {
  try {
    localStorage.setItem(HANDOFF_KEY, JSON.stringify(h));
  } catch {}
  return "/dashboard?create=video&prompt=1";
}
