import { amountInWords, inWords, type ChoiceField, type Field, type NumberField, type Value } from "@forty/protocol";
import { useId, useState, type ReactNode } from "react";

/** As many answers as fit side by side. With more, they go in a list to pick from. */
const SIDE_BY_SIDE = 3;
/** A list longer than this is easier to search in the order of the alphabet. */
const LONG = 10;

export interface FormFieldProps {
  field: Field;
  value: Value | undefined;
  /** What is wrong with it, in words for whoever filled it in. */
  problem?: string;
  onChange(value: Value): void;
}

/** One question of a company's form, drawn from the company's public file. */
export function FormField(props: FormFieldProps) {
  const { field } = props;
  if (field.kind === "yes-no") {
    const { yes, no } = field;
    return <Buttons {...props} answers={[{ value: true, label: yes.label }, { value: false, label: no.label }]} />;
  }
  if (field.kind === "number") return field.names ? <Pick {...props} answers={named(field)} /> : <Amount {...props} field={field} />;
  const answers = optionsOf(field);
  return answers.length > SIDE_BY_SIDE ? <Pick {...props} answers={answers} /> : <Buttons {...props} answers={answers} />;
}

interface AnswerTo {
  value: Value;
  label: string;
}

const named = ({ names }: NumberField): AnswerTo[] => Object.entries(names!).map(([value, label]) => ({ value: Number(value), label }));

function optionsOf({ options }: ChoiceField): AnswerTo[] {
  const answers = options.map(({ id, label }) => ({ value: id, label }));
  return answers.length > LONG ? answers.sort((one, other) => one.label.localeCompare(other.label)) : answers;
}

/** The hint and the problem, and what ties them to the question for someone who listens to the page. */
function useNotes({ hint }: Pick<Field, "hint">, problem?: string) {
  const id = useId();
  const described = [hint && `${id}-hint`, problem && `${id}-problem`].filter(Boolean).join(" ");
  return {
    id,
    marks: { "aria-describedby": described || undefined, "aria-invalid": problem ? true : undefined },
    hint: hint ? (
      <small id={`${id}-hint`} className="ask-hint">
        {hint}
      </small>
    ) : null,
    problem: problem ? (
      <small id={`${id}-problem`} className="ask-problem">
        {problem}
      </small>
    ) : null,
  };
}

export interface WrittenFieldProps {
  name: string;
  label: string;
  hint?: string;
  problem?: string;
  /** Draws the box itself, with the marks that tie it to its label and notes. */
  children(marks: { id: string }): ReactNode;
}

/** A question with one line to answer on. The visitor's name uses it too. */
export function WrittenField({ name, label, hint, problem, children }: WrittenFieldProps) {
  const notes = useNotes({ hint }, problem);
  return (
    <div className="ask" data-field={name}>
      <label htmlFor={notes.id}>{label}</label>
      {notes.hint}
      {notes.problem}
      {children({ id: notes.id, ...notes.marks })}
    </div>
  );
}

const digits = (text: string) => text.replace(/[$,\s]/g, "");

function Amount({ field, value, problem, onChange }: FormFieldProps & { field: NumberField }) {
  const { unit } = field;
  const written = (number: number) => (Number.isNaN(number) ? "" : unit === "$" ? number.toLocaleString("en-US") : String(number));
  const [text, setText] = useState(written(Number(value)));
  return (
    <WrittenField name={field.id} label={field.label} hint={field.hint} problem={problem}>
      {(marks) => (
        <span className="ask-line">
          {unit === "$" && <i aria-hidden="true">$</i>}
          <input
            {...marks}
            inputMode="numeric"
            autoComplete="off"
            maxLength={14}
            value={text}
            onChange={({ target }) => {
              setText(target.value);
              onChange(digits(target.value) ? Number(digits(target.value)) : NaN);
            }}
            onBlur={() => Number.isInteger(value) && setText(written(Number(value)))}
          />
          {unit && unit !== "$" && <i>{amountInWords(field, Number(value) === 1 ? 1 : 2).replace(/^\d+ /, "")}</i>}
        </span>
      )}
    </WrittenField>
  );
}

function Pick({ field, value, problem, onChange, answers }: FormFieldProps & { answers: AnswerTo[] }) {
  return (
    <WrittenField name={field.id} label={field.label} hint={field.hint} problem={problem}>
      {(marks) => (
        <span className="ask-line ask-pick">
          <select {...marks} value={inWords(field, value)} onChange={({ target }) => onChange(answers.find(({ label }) => label === target.value)!.value)}>
            {answers.map(({ label }) => (
              <option key={label}>{label}</option>
            ))}
          </select>
        </span>
      )}
    </WrittenField>
  );
}

function Buttons({ field, value, problem, onChange, answers }: FormFieldProps & { answers: AnswerTo[] }) {
  const notes = useNotes(field, problem);
  return (
    <fieldset className="ask" data-field={field.id} aria-describedby={notes.marks["aria-describedby"]}>
      <legend>{field.label}</legend>
      {notes.hint}
      {notes.problem}
      <div className="ask-side">
        {answers.map((answer) => (
          <label key={answer.label}>
            <input type="radio" name={notes.id} checked={answer.value === value} onChange={() => onChange(answer.value)} />
            <span>{answer.label}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
