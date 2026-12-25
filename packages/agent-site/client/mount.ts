/**
 * Starts the organisers' browser runtime inside the page, and shows this site's own
 * dialog before any action that cannot be undone.
 *
 * The runtime is loaded from /runtime at run time and is never bundled, so what runs is
 * the published copy, byte for byte.
 */

import { runErrand, type Errand, type ErrandEngine, type ErrandResult } from "./errands.ts";

export type { Errand, ErrandResult, Exchange } from "./errands.ts";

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
  /** Asks the site's own agents, as if the visitor had typed it in the chat. */
  ask(text: string): Promise<string>;
  /** Types a question into the chat and sends it, for a visitor who pressed it. */
  say(text: string): void;
  /** Sends the site's agents to other sites' agents, for something the visitor has just agreed to on the page. */
  errand(errand: Errand): Promise<ErrandResult>;
}

/** Something that can answer in place of an AI model. */
export interface StandInModel {
  mock: true;
  chat(request: never): Promise<object>;
}

interface Engine extends ErrandEngine {
  top: { llm: object };
  _compile(...input: unknown[]): Promise<{ llm: object }>;
  runTurn(text: string, options?: object): Promise<{ text: string }>;
  mockLLM: boolean;
  publisherFundedLLM: boolean;
  byokKey: string;
  routerOverride: string;
  modelOverride: string;
  onActionConfirm: (items: ActionRequest[]) => Promise<boolean>;
  onConsent: (info: unknown) => Promise<string>;
}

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
  const model = needsKey ? options.withoutKey?.() : undefined;
  if (model) {
    standIn(engine, model, hasKey);
    dressForNoKey(root);
  }
  tidy(root);
  if (!needsKey || options.withoutKey) {
    const first = root.querySelector("#ns-msgs .ns-msg.bot");
    if (first) first.textContent = options.greeting;
  }
  return {
    needsKey,
    ask: async (text) => (await engine.runTurn(text)).text,
    say(text) {
      const input = root.querySelector<HTMLInputElement>("#ns-input");
      if (!input || input.disabled) return;
      input.value = text;
      root.querySelector<HTMLButtonElement>("#ns-send")?.click();
    },
    async errand(errand) {
      // An engine of its own, so that an errand never ends up in the visitor's chat, nor the chat in an errand.
      const { byokKey, routerOverride, modelOverride } = engine;
      const own = new runtime.Engine({ ...place, byokKey, routerOverride, modelOverride });
      if (model) standIn(own, model, hasKey);
      await own.loadTop();
      return runErrand(own, errand);
    },
  };
}

/**
 * Lets `model` answer until there is a key. The runtime then runs the published network as it
 * always does, partners included, and only the model's part is played by someone else.
 */
function standIn(engine: Engine, model: StandInModel, hasKey: () => boolean) {
  const compile = engine._compile.bind(engine);
  engine._compile = async (...input) => {
    const compiled = await compile(...input);
    return hasKey() ? compiled : { ...compiled, llm: model };
  };
  if (engine.top) engine.top.llm = model;
  engine.mockLLM = true;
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
  const badge = root.querySelector(".ns-llmbadge");
  if (badge) {
    badge.className = "ns-llmbadge";
    badge.textContent = "Works without a key";
    badge.setAttribute("title", "Plain rules on this page play the agents. Add your own AI key for real conversation.");
  }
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
