import { SAMPLES } from "../applications.ts";

/** One tab for each person. A person with two letters keeps one tab. */
const PEOPLE = SAMPLES.filter(({ person }, index) => SAMPLES.findIndex((other) => other.person === person) === index);

export interface LetterTabsProps {
  /** The sample person whose letter is open, or null for the visitor's own. */
  person: string | null;
  onOpen(sample: string): void;
  onOwn(): void;
}

export function LetterTabs({ person, onOpen, onOwn }: LetterTabsProps) {
  return (
    <div className="letter-tabs" role="group" aria-label="Whose letter">
      {PEOPLE.map((sample) => (
        <button
          key={sample.id}
          type="button"
          data-do="open-letter"
          data-letter={sample.id}
          aria-pressed={sample.person === person}
          onClick={() => onOpen(sample.id)}
        >
          {sample.person.split(" ")[0]}
        </button>
      ))}
      <button type="button" data-do="own-case" aria-pressed={person === null} onClick={onOwn}>
        Your own
      </button>
    </div>
  );
}
