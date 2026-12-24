import { companyWithId, problemsOn, problemWith, wondersOn, type Field } from "@forty/protocol";
import { Frieze } from "@forty/ui";
import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { ABOUT } from "../about.ts";
import { SAMPLES } from "../applications.ts";
import { openOwn, PERSON, startingForm } from "../journey.ts";
import { answered, formIn, sorted, type OwnCase } from "../ownCase.ts";
import { capital, shortName } from "../words.ts";
import { FormField, WrittenField } from "./FormField.tsx";
import { LetterTabs } from "./LetterTabs.tsx";
import { Shelf } from "./Shelf.tsx";
import { useLandingFocus } from "./useLandingFocus.ts";
import { WhoDecided } from "./WhoDecided.tsx";

export interface CaseScreenProps {
  own: OwnCase;
  onChange(own: OwnCase): void;
  /** Opens one of the sample letters instead. */
  onOpen(sample: string): void;
  /** For a company that has not joined. */
  onOther(): void;
}

/** The visitor's own application, on the form of a company that has joined. */
export function CaseScreen({ own, onChange, onOpen, onOther }: CaseScreenProps) {
  const heading = useLandingFocus<HTMLHeadingElement>();
  const company = companyWithId(own.company);
  const { kind } = ABOUT.companies.find(({ id }) => id === own.company)!;
  const name = shortName(company.name);
  const starter = SAMPLES.find((sample) => sample.company === company.id)!.person.split(" ")[0];

  // The figures wonder about these very answers, as long as they can be read.
  const form = formIn(own);
  const wonders = useMemo(
    () => wondersOn(company, Object.keys(problemsOn(company, form)).length ? startingForm(company) : form),
    [company, form],
  );

  return (
    <section className="desk desk-letter desk-case" aria-labelledby="own-case">
      <div className="desk-words">
        <h1 id="own-case" tabIndex={-1} ref={heading}>
          Now try it as yourself
        </h1>
        <p className="lead">
          This form starts with {starter}’s answers, so change what you like. {name}’s AI answers in a signed letter, and
          then you can ask what would have changed that answer.
        </p>
        <WhoDecided company={own.company} onCompany={(id) => onChange({ ...own, company: id })} onOther={onOther} />
        <p className="case-note">
          {name} is {kind} we invented, so nothing here is a real decision. Your answers go to its server, which keeps
          nothing. The team behind this page runs that server.
        </p>
      </div>
      <div className="desk-sheets">
        <LetterTabs person={null} onOpen={onOpen} onOwn={() => {}} />
        <CompanyForm key={own.company} own={own} onChange={onChange} />
      </div>
      <Frieze questions={wonders} />
      <Shelf />
    </section>
  );
}

/** The company's form on a sheet of paper. Each one starts with a sample's answers. */
function CompanyForm({ own, onChange }: Pick<CaseScreenProps, "own" | "onChange">) {
  const company = companyWithId(own.company);
  const form = formIn(own);
  const { first, later } = sorted(company);
  const [problems, setProblems] = useState<Record<string, string>>({});
  const [tries, setTries] = useState(0);
  const sheet = useRef<HTMLFormElement>(null);

  // The keyboard goes to the first thing that needs another look, wherever it is.
  useEffect(() => {
    const wrong = sheet.current?.querySelector<HTMLElement>("[aria-invalid]");
    const folded = wrong?.closest("details");
    if (folded) folded.open = true;
    wrong?.focus();
  }, [tries]);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const found = await openOwn(company.id, own.person, form);
    setProblems(found);
    if (Object.keys(found).length) setTries((now) => now + 1);
  };
  const field = (question: Field) => (
    <FormField
      key={question.id}
      field={question}
      value={form[question.id]}
      problem={problems[question.id]}
      onChange={(value) => {
        onChange(answered(own, question.id, value));
        // Once something was wrong, it says so until it is right.
        if (problems[question.id]) setProblems({ ...problems, [question.id]: problemWith(question, value) ?? "" });
      }}
    />
  );

  return (
    <form className="letter case-form" ref={sheet} noValidate onSubmit={submit} aria-label={`${capital(company.application)} to ${company.name}`}>
      <header>
        <b>{company.name}</b>
        <span>{capital(company.application)}</span>
      </header>
      <WrittenField name={PERSON} label="Name on the letter" hint="It can be made up. The AI never reads it." problem={problems[PERSON]}>
        {(marks) => (
          <span className="ask-line">
            <input
              {...marks}
              autoComplete="name"
              maxLength={60}
              value={own.person}
              onChange={({ target }) => {
                onChange({ ...own, person: target.value });
                if (target.value.trim()) setProblems({ ...problems, [PERSON]: "" });
              }}
            />
          </span>
        )}
      </WrittenField>
      <div className="asks">{first.map(field)}</div>
      <details>
        <summary>{later.length} more questions, already answered</summary>
        <div className="asks">{later.map(field)}</div>
      </details>
      <button type="submit" className="main-button" data-do="apply">
        Send it to {shortName(company.name)}
      </button>
    </form>
  );
}
