/** One moment of the story: what it waits for, what it says, and what it presses then. */
export interface Scene {
  /** Shows once this is on the page. */
  when: string;
  say: string;
  /** How long it takes to read. */
  read: number;
  /** Brings this into view first. */
  show?: string;
  press?: string;
}

/** Kenya's story, played on the real page: every press here is one a visitor could make. */
export const STORY: Scene[] = [
  {
    when: ".desk .letter-answer",
    say: "Kenya asked for a job, and an AI said no. Was it the first name?",
    read: 4_200,
    press: '[data-do="ready-worry"]',
  },
  {
    when: ".desk-send",
    say: "Our agent picked what to test, and shows why. This is what would leave the page, and nothing has left yet.",
    read: 5_000,
    press: '[data-do="send"]',
  },
  { when: ".room .room-words", say: "Our agents now ask four other sites. Three of them hold the fingerprint of that AI.", read: 3_000 },
  {
    when: ".room[data-told]",
    say: "The same form, read by the same AI. Named Emily, Kenya would have got a yes.",
    read: 6_500,
    press: 'header [data-do="proof"]',
  },
  {
    when: ".panel .verdict[data-good='true']",
    say: "How do we know it was the same AI? The two halves of its fingerprint fit.",
    read: 5_000,
    show: ".halves",
    press: '.panel [data-do="rehearse-turned-answer"]',
  },
  {
    when: ".panel .verdict[data-good='false']",
    say: "Here the company lies about one single answer. The halves no longer fit, so no answer shows.",
    read: 6_000,
    show: ".halves",
    press: '.panel [data-do="ask-again"]',
  },
  { when: ".panel .verdict[data-good='true']", say: "Now it is honest again.", read: 2_200, press: ".panel .panel-close" },
  { when: ".room[data-told]:not([hidden])", say: "So what can Kenya do about it?", read: 2_400, press: '.room [data-do="reply"]' },
  {
    when: ".letter-reply",
    say: "The page writes the letter back. One change was enough, so it asks for a person to look again.",
    read: 7_000,
  },
];

/** Longer than any answer takes. */
const COMES_WITHIN = 40_000;
const LOOK_EVERY = 120;
/** How long the thing it presses is marked first, so that people see what happens. */
const MARKED_FOR = 900;

/** What the line of words covers at the foot of a phone. */
const BAR = 190;

export class Stopped extends Error {}

/** Plays the scenes one after another. Rejects with `Stopped` when `signal` ends it. */
export async function play(scenes: Scene[], options: { signal: AbortSignal; isPaused(): boolean; onScene(index: number): void }): Promise<void> {
  const { signal, isPaused, onScene } = options;
  const wait = async (ms: number) => {
    for (let left = ms; left > 0; ) {
      await new Promise((resolve) => setTimeout(resolve, LOOK_EVERY));
      if (signal.aborted) throw new Stopped();
      if (!isPaused()) left -= LOOK_EVERY;
    }
  };
  const find = async (selector: string) => {
    for (let left = COMES_WITHIN; left > 0; left -= LOOK_EVERY) {
      const found = document.querySelector<HTMLElement>(selector);
      if (found && !(found as HTMLButtonElement).disabled) return found;
      await wait(LOOK_EVERY);
    }
    throw new Error(`The story waited for ${selector}, and it did not come.`);
  };
  for (const [index, { when, read, show, press }] of scenes.entries()) {
    await find(when);
    if (show) document.querySelector(show)?.scrollIntoView({ block: "center" });
    onScene(index);
    await wait(read);
    if (!press) continue;
    const button = await find(press);
    const { top, bottom } = button.getBoundingClientRect();
    if (top < 0 || bottom > innerHeight - BAR) button.scrollIntoView({ block: "center" });
    button.setAttribute("data-story-presses", "");
    await wait(MARKED_FOR).finally(() => button.removeAttribute("data-story-presses"));
    button.click();
    // What it changes has to be drawn before the next scene looks for it.
    await wait(LOOK_EVERY);
  }
}
