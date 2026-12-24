import { COMPANIES } from "@forty/protocol";

export interface WhoDecidedProps {
  /** The company whose form is open, or null for one that has not joined. */
  company: string | null;
  onCompany(id: string): void;
  onOther(): void;
}

/** A company that has joined can be asked here. Every other one gets a letter. */
export function WhoDecided({ company, onCompany, onOther }: WhoDecidedProps) {
  return (
    <fieldset className="choices">
      <legend>What is it about?</legend>
      {COMPANIES.map(({ id, application }) => (
        <button key={id} type="button" data-do="own-company" data-company={id} aria-pressed={id === company} onClick={() => onCompany(id)}>
          {`A ${application}`}
        </button>
      ))}
      <button type="button" data-do="own-other" aria-pressed={company === null} onClick={onOther}>
        Something else
      </button>
    </fieldset>
  );
}
