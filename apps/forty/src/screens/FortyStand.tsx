import { companyCalled, mostTelling, rowNames, youIn, type Company, type FortyResult, type Letter, type SetId, type Version } from "@forty/protocol";
import { Crowd, Figure, placeOf, useNarrow, type CrowdLayout, type CrowdProps } from "@forty/ui";
import { useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { shortTitle, tally } from "../words.ts";

const TEN = 10;
const START = [0, 1, 2, 3];
const word = { yes: "Yes", no: "No" };

export interface FortyStandProps {
  set: SetId;
  /** The forty answers, once they may be read. */
  result: FortyResult | null;
  letter: Letter;
  /** The facts about them that worry them. */
  worries: string[];
  crowd: Omit<CrowdProps, "children" | "depths" | "hovered" | "focused">;
}

interface Front {
  set: SetId;
  /** The row that stands in front. */
  row: number;
  /** How far back each row stands. */
  depths: number[];
  /** Which of the ten was picked, or -1. */
  column: number;
}

/**
 * The row that tells most steps forward: the one with a single change that was enough, or with the smallest
 * one. That is the row its headline is about. A worry about who they are already comes first.
 */
function firstFront(company: Company, set: SetId, result: FortyResult | null, worries: string[]): Front {
  const telling = set === "ask" ? result?.nearest : worries.length ? null : mostTelling(company, result?.versions ?? []);
  const row = telling ? Math.floor(telling.index / TEN) : 0;
  return { set, row, depths: START.map((depth) => (depth === row ? 0 : depth < row ? depth + 1 : depth)), column: -1 };
}

/** Four rows of ten. One row stands in front, where each of the ten can be read. */
export function FortyStand({ set, result, letter, worries, crowd }: FortyStandProps) {
  const company = companyCalled(letter.company);
  const { answer, form } = letter;
  const narrow = useNarrow();
  const [kept, setFront] = useState<Front | null>(null);
  const [hovered, setHovered] = useState(-1);
  const front = kept?.set === set ? kept : firstFront(company, set, result, worries);

  const bring = (row: number) => {
    const from = front.depths[row]!;
    if (!from) return;
    const depths = front.depths.map((depth, index) => (index === row ? 0 : depth < from ? depth + 1 : depth));
    setFront({ set, row, depths, column: -1 });
    setHovered(-1);
  };
  const pick = (column: number) => setFront({ ...front, column });

  const ten = result?.versions.slice(front.row * TEN, front.row * TEN + TEN) ?? [];
  const pointed = hovered >= 0 ? hovered : front.column;
  const index = (column: number) => (column < 0 ? -1 : front.row * TEN + column);
  const names = result ? rowNames(company, set, result.rows.map(({ id }) => id), answer, worries) : [];

  const rows = (layout?: CrowdLayout) =>
    result && (
      <Rows
        result={result}
        names={names}
        front={front.row}
        onBring={bring}
        placeOfRow={(row) => {
          if (!layout) return undefined;
          const last = placeOf(layout.stage, front.depths[row]!, TEN - 1);
          return { left: last.x + last.width + 20, top: last.y + last.height * 0.34 };
        }}
      />
    );

  return (
    <div className="stand" data-ready={Boolean(result) || undefined}>
      <Crowd {...crowd} depths={front.depths} hovered={index(pointed)} focused={index(front.column)}>
        {(layout) =>
          result &&
          !layout.phone && (
            <>
              <FrontRow
                ten={ten}
                label={names[front.row]!}
                picked={front.column}
                layout={layout}
                onPick={pick}
                onHover={setHovered}
              />
              {rows(layout)}
              <p className="you-caption" style={{ left: layout.youX, top: layout.stage.y + 11 }} aria-hidden="true">
                You
                <small>{shortTitle(youIn(company, form, set))}</small>
              </p>
            </>
          )
        }
      </Crowd>
      {narrow && result && (
        <>
          {rows()}
          <Cards ten={ten} label={names[front.row]!} picked={front.column} onPick={pick} />
        </>
      )}
      <p className="told">{result && <Told version={ten[pointed]} ten={ten} lead={result.rows[front.row]!.lead} answer={answer} />}</p>
    </div>
  );
}

/** What the page says about the one that is pointed at, or about all ten. */
function Told({ version, ten, lead, answer }: { version: Version | undefined; ten: Version[]; lead: string; answer: Letter["answer"] }) {
  if (version) {
    return (
      <>
        If {version.say}, the answer would have been <strong>{version.answer}</strong>
        {version.answer === answer ? ", the same as yours." : "."}
      </>
    );
  }
  const yes = ten.filter((one) => one.answer === "yes").length;
  return (
    <>
      {lead}, {yes === 0 || yes === ten.length ? `all ten got a ${yes ? "yes" : "no"}` : `${yes} of these ten got a yes`}.
    </>
  );
}

interface RowsProps {
  result: FortyResult;
  names: string[];
  front: number;
  onBring(row: number): void;
  placeOfRow(row: number): { left: number; top: number } | undefined;
}

/** The names of the four rows, each beside its people. Pressing one brings it to the front. */
function Rows({ result, names, front, onBring, placeOfRow }: RowsProps) {
  const list = useRef<HTMLDivElement>(null);
  const move = (event: KeyboardEvent) => {
    const step = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[event.key];
    if (!step) return;
    event.preventDefault();
    const row = (front + step + names.length) % names.length;
    onBring(row);
    (list.current!.children[row] as HTMLElement).focus();
  };
  return (
    <div className="rows" role="tablist" aria-label="Which ten stand in front" ref={list} onKeyDown={move}>
      {names.map((name, row) => {
        const said = tally(result.versions.slice(row * TEN, row * TEN + TEN).map(({ answer }) => answer));
        return (
          <button
            key={row}
            type="button"
            role="tab"
            id={`row-${row}`}
            aria-selected={row === front}
            aria-controls="front-row"
            tabIndex={row === front ? 0 : -1}
            style={placeOfRow(row)}
            onClick={() => onBring(row)}
          >
            <span>{name}</span>
            <small data-some={said !== "all no" || undefined}>{said}</small>
          </button>
        );
      })}
    </div>
  );
}

interface TenProps {
  ten: Version[];
  label: string;
  picked: number;
  onPick(column: number): void;
}

/** Arrow keys walk along the ten, and only one of them is a stop for the Tab key. */
function useWalk(picked: number, onPick: (column: number) => void) {
  const list = useRef<HTMLOListElement>(null);
  const stop = Math.max(0, picked);
  return {
    list,
    stop,
    onKeyDown(event: KeyboardEvent) {
      const next = { ArrowRight: stop + 1, ArrowLeft: stop - 1, Home: 0, End: TEN - 1 }[event.key];
      if (next === undefined) return;
      event.preventDefault();
      const column = Math.min(TEN - 1, Math.max(0, next));
      onPick(column);
      list.current!.querySelectorAll("button")[column]!.focus();
    },
  };
}

const sayFor = ({ say, answer }: Version) => `If ${say}: ${answer}`;

/** The ten in front, on top of their drawing. */
function FrontRow({ ten, label, picked, onPick, layout, onHover }: TenProps & { layout: CrowdLayout; onHover(column: number): void }) {
  const { list, stop, onKeyDown } = useWalk(picked, onPick);
  const over = (event: PointerEvent, column: number) => event.pointerType !== "touch" && onHover(column);
  return (
    <div id="front-row" role="tabpanel" aria-label={label}>
    <ol className="front-row" ref={list} onKeyDown={onKeyDown} onPointerLeave={() => onHover(-1)}>
      {ten.map((version, column) => {
        const { x, y, width, height } = placeOf(layout.stage, 0, column);
        return (
          <li key={column} style={{ left: x, top: y, width, height }}>
            <button
              type="button"
              tabIndex={column === stop ? 0 : -1}
              aria-label={sayFor(version)}
              data-answer={version.answer}
              onFocus={() => onPick(column)}
              onClick={() => onPick(column)}
              onPointerEnter={(event) => over(event, column)}
            >
              <span className="caption" aria-hidden="true">
                <b>{word[version.answer]}</b>
                {shortTitle(version.title)}
              </span>
            </button>
          </li>
        );
      })}
    </ol>
    </div>
  );
}

/** The same ten on a phone, large enough to read and to press. */
function Cards({ ten, label, picked, onPick }: TenProps) {
  const { list, stop, onKeyDown } = useWalk(picked, onPick);
  return (
    <div id="front-row" role="tabpanel" aria-label={label}>
    <ol className="cards" ref={list} onKeyDown={onKeyDown}>
      {ten.map((version, column) => (
        <li key={column}>
          <button
            type="button"
            tabIndex={column === stop ? 0 : -1}
            aria-label={sayFor(version)}
            aria-pressed={column === picked}
            data-answer={version.answer}
            onClick={() => onPick(column)}
          >
            <Figure yes={version.answer === "yes"} />
            <span className="caption" aria-hidden="true">
              <b>{word[version.answer]}</b>
              {shortTitle(version.title)}
            </span>
          </button>
        </li>
      ))}
    </ol>
    </div>
  );
}
