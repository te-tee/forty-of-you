/**
 * Starts the organisers' browser runtime inside the page, and shows this site's own
 * dialog before any action that cannot be undone.
 *
 * The runtime is loaded from /runtime at run time and is never bundled, so what runs is
 * the published copy, byte for byte.
 */

import { runErrand, runWork, type Errand, type ErrandEngine, type ErrandResult, type Work } from "./errands.ts";

export type { Errand, ErrandResult, Exchange, Work } from "./errands.ts";

export interface ActionRequest {
  action: string;
  origin: string;
  effect: "read" | "write" | "irreversible";
  arguments: Record<string, unknown>;
}

export interface DialogWords {
  title: string;
  sentence: string;
  confirm: string;
  decline: string;
}

export interface AgentMountOptions {
  /** The first line in the chat once it can answer. */
  greeting: string;
  /** Plays the agents while the visitor has no key. Their own key and model always win. */
  withoutKey?: () => StandInModel;
  /** Called with everything the visitor says in the chat. */
  onQuestion?: (text: string) => void;
  /** What the dialog says for each action that cannot be undone. */
  dialogs?: Record<string, DialogWords>;
  /**
   * Facts the visitor sees in the dialog, or a refusal when the site's own check already
   * says no. A refusal opens no dialog.
   */
  review?: (request: ActionRequest) => { details?: Record<string, string>; refusal?: string };
}

export interface AgentHandle {
  /** True until the visitor has given a key, when the site does not pay for the model. */
  needsKey: boolean;
  /** Lets a model without a key play the agents in the chat from now on, or plain rules again. */
  playWith(model: AnyModel | null, name: string): void;
  /** Types a question into the chat and sends it, for a visitor who pressed it. */
  say(text: string): void;
  /** Sends the site's agents to other sites' agents, for something the visitor has just agreed to on the page. */
  errand(errand: Errand): Promise<ErrandResult>;
  /**
   * Has the site's agents do something on the page itself, apart from the chat. `by` plays them, and otherwise
   * whoever plays the chat does. Gives back what they said, or null when the page had what it wanted before that.
   */
  work(work: Work & { by?: AnyModel }): Promise<string | null>;
  /** Who plays the agents right now. */
  player(): Player;
  /** The model behind the visitor's own key. */
  model(): AnyModel;
}

export interface Player {
  name: string;
  /** False for plain rules, which are no AI. */
  real: boolean;
}

/** Something that can answer in place of an AI model that needs a key. */
export interface StandInModel {
  /** Tells the runtime that no key is needed and nothing is paid for. */
  mock: true;
  baseUrl: string;
  chat(request: never): Promise<object>;
}

/** Whatever answers for the agents: the runtime's own client with the visitor's key, or a stand-in. */
export type AnyModel = Pick<StandInModel, "chat">;

/** The runtime's own record of what its agents do. Its panel draws the agents from it. */
interface Trace extends EventTarget {
  dispatchEvent(event: Event): boolean;
}

interface Engine extends ErrandEngine {
  trace: Trace;
  top: { llm: AnyModel } | null;
  _compile(...input: unknown[]): Promise<{ llm: AnyModel }>;
  runTurn(text: string, options?: object): Promise<{ text: string }>;
  mockLLM: boolean;
  publisherFundedLLM: boolean;
  byokKey: string;
  routerOverride: string;
  modelOverride: string;
  onActionConfirm: (items: ActionRequest[]) => Promise<boolean>;
}

export const PLAIN_RULES = "Plain rules, no AI key needed";

export async function mountAgent(root: HTMLElement, options: AgentMountOptions): Promise<AgentHandle> {
  const runtimeUrl = new URL("/runtime/index.js", location.href).href;
  const runtime = (await import(/* @vite-ignore */ runtimeUrl)) as {
    boot: (root: HTMLElement, options: object) => Promise<{ engine: Engine }>;
    Engine: new (options: object) => Engine;
  };
  const place = {
    originUrl: `${location.origin}/`,
    sandboxWorkerUrl: new URL("/runtime/sandbox-worker.js", location.href).href,
  };
  const { engine } = await runtime.boot(root, place);

  const runtimeConfirm = engine.onActionConfirm;
  engine.onActionConfirm = (items) => confirmAction(items, options, runtimeConfirm);
  const runtimeConsent = engine.onConsent;
  engine.onConsent = async (info) => {
    const answer = runtimeConsent(info);
    focusConsentCard(root);
    return answer;
  };

  const hasKey = () => Boolean(engine.byokKey && engine.byokKey !== "demo");
  const needsKey = !engine.mockLLM && !engine.publisherFundedLLM && !hasKey();
  const plainRules = needsKey ? options.withoutKey?.() : undefined;
  // Partners' networks keep the model they were loaded with, so the one who plays can change behind this one.
  let player: AnyModel | undefined = plainRules;
  let playerNow: Player = plainRules ? { name: PLAIN_RULES, real: false } : { name: "your own AI", real: true };
  const stage: StandInModel = { mock: true, baseUrl: "", chat: (request) => player!.chat(request) };
  castModel(engine, (own) => (plainRules && !hasKey() ? stage : own));
  if (plainRules) {
    engine.mockLLM = true;
    dressForNoKey(root);
  }
  tidy(root);
  if (!needsKey || plainRules) {
    const first = root.querySelector("#ns-msgs .ns-msg.bot");
    if (first) first.textContent = options.greeting;
  }
  if (options.onQuestion) {
    const runTurn = engine.runTurn.bind(engine);
    engine.runTurn = (text, how) => {
      options.onQuestion!(text);
      return runTurn(text, how);
    };
  }

  /** An engine of its own, so that work from the page never ends up in the visitor's chat, nor the chat in it. */
  const apart = async (by?: AnyModel) => {
    const { byokKey, routerOverride, modelOverride } = engine;
    const own = new runtime.Engine({ ...place, byokKey, routerOverride, modelOverride });
    castModel(own, (model) => by ?? (plainRules && !hasKey() ? plainRules : model));
    await own.loadTop();
    return own;
  };

  return {
    needsKey,
    say(text) {
      const input = root.querySelector<HTMLInputElement>("#ns-input");
      if (!input || input.disabled) return;
      input.value = text;
      root.querySelector<HTMLButtonElement>("#ns-send")?.click();
    },
    playWith(model, name) {
      player = model ?? plainRules;
      playerNow = { name, real: Boolean(model) };
      engine.resetHistory();
      nameModel(root, name);
    },
    player: () => (hasKey() ? { name: "your own AI", real: true } : playerNow),
    model: () => engine.top!.llm,
    async errand(errand) {
      const own = await apart();
      showInPanel(own, engine, root);
      return runErrand(own, errand);
    },
    async work({ by, ...work }) {
      let over = false;
      void work.done.then(() => (over = true));
      const playing = by ?? (hasKey() ? undefined : player);
      const own = await apart(
        playing && {
          // Once the page has what it wanted, no model goes on thinking about it.
          chat: (request) => (over ? Promise.reject(new Error("This work is done.")) : playing.chat(request)),
        },
      );
      return runWork(own, work);
    },
  };
}

/**
 * Shows in the panel's list of agents whom an errand is talking to, and that they are done. The runtime draws that
 * list from the record of the chat's engine only.
 */
function showInPanel(from: Engine, to: Engine, root: HTMLElement) {
  const TALK = ["remote_fetch", "remote_call", "model_call"];
  const tell = (detail: object) => to.trace.dispatchEvent(new CustomEvent("event", { detail }));
  // Our own agent is the first at work.
  tell({ id: "errand", kind: "model_call", phase: "start", origin: location.host });
  from.trace.addEventListener("event", (event) => {
    const { detail } = event as CustomEvent<{ kind: string; phase: string }>;
    const over = detail.kind === "run" && detail.phase === "end";
    if (!over && !(detail.phase === "start" && TALK.includes(detail.kind))) return;
    tell(detail);
    const status = root.querySelector("#ns-status-text");
    if (over && status) status.textContent = "Done. Their answers are on the page.";
  });
}

/**
 * Decides who plays the model's part, for this site's network and for every partner's that runs in this page. The
 * runtime runs the published networks as it always does, and the visitor's own key and model always win.
 */
function castModel(engine: Engine, cast: (own: AnyModel) => AnyModel) {
  const compile = engine._compile.bind(engine);
  engine._compile = async (...input) => {
    const compiled = await compile(...input);
    return { ...compiled, llm: cast(compiled.llm) };
  };
  if (engine.top) engine.top.llm = cast(engine.top.llm);
}

/** What is for developers goes behind the settings, so that the chat itself is only a chat. */
function tidy(root: HTMLElement) {
  const settings = root.querySelector<HTMLDetailsElement>(".ns-settings");
  const technical = [".ns-devtoggle", ".ns-action-status"].flatMap((name) => root.querySelector(name) ?? []);
  settings?.append(...technical);
}

function dressForNoKey(root: HTMLElement) {
  // Nobody needs a key yet, so the form for one waits behind its own heading.
  const settings = root.querySelector<HTMLDetailsElement>(".ns-settings");
  if (settings) settings.open = false;
  nameModel(root, PLAIN_RULES);
}

function nameModel(root: HTMLElement, name: string) {
  const badge = root.querySelector(".ns-llmbadge");
  if (!badge) return;
  badge.className = "ns-llmbadge";
  badge.textContent = name;
  badge.removeAttribute("title");
}

async function confirmAction(
  items: ActionRequest[],
  options: AgentMountOptions,
  runtimeConfirm: Engine["onActionConfirm"],
): Promise<boolean> {
  const [item] = items;
  const words = item && item.origin === location.origin ? options.dialogs?.[item.action] : undefined;
  if (items.length !== 1 || !item || !words) {
    // Our own dialog shows one action at a time, so a bundle that holds one runs nothing.
    const ours = items.find((entry) => entry.origin === location.origin && options.dialogs?.[entry.action]);
    if (ours) throw new Error("Nothing ran. Ask for that step on its own.");
    return runtimeConfirm(items);
  }
  const { details = {}, refusal } = options.review?.(item) ?? {};
  if (refusal) throw new Error(refusal);
  return openDialog(words, details, item);
}

function openDialog(words: DialogWords, details: Record<string, string>, item: ActionRequest): Promise<boolean> {
  return new Promise((resolve) => {
    const dialog = document.createElement("dialog");
    dialog.className = "agent-dialog";
    dialog.setAttribute("aria-labelledby", "agent-dialog-title");

    const title = element("h2", words.title);
    title.id = "agent-dialog-title";
    // Focus starts on the heading, so a stray Enter confirms nothing.
    title.tabIndex = -1;
    title.autofocus = true;

    const list = document.createElement("dl");
    for (const [label, value] of Object.entries(details)) list.append(element("dt", label), element("dd", value));

    const exact = document.createElement("details");
    exact.append(
      element("summary", "Exactly what will run"),
      element("pre", `${item.action} on ${item.origin}\n${JSON.stringify(item.arguments, null, 2)}`),
    );

    const confirm = button(words.confirm, "agent-dialog-confirm", () => dialog.close("confirm"));
    const decline = button(words.decline, "agent-dialog-decline", () => dialog.close("decline"));
    const buttons = document.createElement("div");
    buttons.className = "agent-dialog-buttons";
    buttons.append(confirm, decline);

    dialog.append(title, element("p", words.sentence), list, exact, buttons);
    dialog.addEventListener("close", () => {
      dialog.remove();
      resolve(dialog.returnValue === "confirm");
    });
    document.body.append(dialog);
    dialog.showModal();
  });
}

function focusConsentCard(root: HTMLElement) {
  const card = [...root.querySelectorAll<HTMLElement>("#ns-msgs .ns-consent")].at(-1);
  const title = card?.querySelector<HTMLElement>(".ns-consent-title");
  if (!card || !title) return;
  // Without a key nothing is paid for, so an estimate of the price only puzzles.
  const estimate = card.querySelector<HTMLElement>(".ns-consent-sub");
  if (estimate?.textContent?.includes("(mock)")) estimate.textContent = estimate.textContent.split(" · ")[0]!;
  card.setAttribute("role", "group");
  card.setAttribute("aria-label", title.textContent ?? "");
  const active = document.activeElement;
  if (active && active !== document.body && !root.contains(active)) return;
  title.tabIndex = -1;
  title.focus();
}

function element<K extends keyof HTMLElementTagNameMap>(tag: K, text: string): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  node.textContent = text;
  return node;
}

function button(label: string, className: string, onClick: () => void): HTMLButtonElement {
  const node = element("button", label);
  node.type = "button";
  node.className = className;
  node.addEventListener("click", onClick);
  return node;
}
