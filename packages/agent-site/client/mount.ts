/**
 * Starts the organisers' browser runtime inside the page, and shows this site's own
 * dialog before any action that cannot be undone.
 *
 * The runtime is loaded from /runtime at run time and is never bundled, so what runs is
 * the published copy, byte for byte.
 */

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
}

interface Engine {
  mockLLM: boolean;
  publisherFundedLLM: boolean;
  byokKey: string;
  onActionConfirm: (items: ActionRequest[]) => Promise<boolean>;
  onConsent: (info: unknown) => Promise<string>;
}

export async function mountAgent(root: HTMLElement, options: AgentMountOptions): Promise<AgentHandle> {
  const runtimeUrl = new URL("/runtime/index.js", location.href).href;
  const { boot } = (await import(/* @vite-ignore */ runtimeUrl)) as {
    boot: (root: HTMLElement, options: object) => Promise<{ engine: Engine }>;
  };
  const { engine } = await boot(root, {
    originUrl: `${location.origin}/`,
    sandboxWorkerUrl: new URL("/runtime/sandbox-worker.js", location.href).href,
  });

  const runtimeConfirm = engine.onActionConfirm;
  engine.onActionConfirm = (items) => confirmAction(items, options, runtimeConfirm);
  const runtimeConsent = engine.onConsent;
  engine.onConsent = async (info) => {
    const answer = runtimeConsent(info);
    focusConsentCard(root);
    return answer;
  };

  const needsKey = !engine.mockLLM && !engine.publisherFundedLLM && (!engine.byokKey || engine.byokKey === "demo");
  if (!needsKey) {
    const first = root.querySelector("#ns-msgs .ns-msg.bot");
    if (first) first.textContent = options.greeting;
  }
  return { needsKey };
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
