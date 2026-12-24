use base64::{Engine, prelude::BASE64_URL_SAFE_NO_PAD as BASE64};
use forty_circuit::{Checker, FACTS, ROWS, Row};
use serde_json::{Value, json};

use crate::desk::{Desk, Refusal};
use crate::form::{Company, Form};
use crate::letter::{Answer, Letter};

const EXAMPLES: &str = include_str!("../../../packages/protocol/src/recipe.examples.json");

/// The public file of every company that has joined.
pub const COMPANIES: [(&str, &str); 2] = [
    ("quillbrook", include_str!("../../../packages/protocol/src/companies/quillbrook.json")),
    ("wrenfield", include_str!("../../../packages/protocol/src/companies/wrenfield.json")),
];

/// The secrets of the test AIs are public. See apps/lender/test/ and apps/agency/test/.
const SECRETS: [&str; 2] =
    [include_str!("../../../apps/lender/test/secret.txt"), include_str!("../../../apps/agency/test/secret.txt")];

/// Forms of one company, and the numbers the browser's code makes of them.
pub fn examples(company: &str) -> Vec<(Form, Vec<u16>)> {
    serde_json::from_value(serde_json::from_str::<Value>(EXAMPLES).unwrap()[company].take()).unwrap()
}

fn desks() -> impl Iterator<Item = (Desk, Vec<(Form, Vec<u16>)>)> {
    COMPANIES.iter().zip(SECRETS).map(|((id, file), secret)| (Desk::new(file, secret).unwrap(), examples(id)))
}

fn decide(desk: &Desk, form: &Form) -> Value {
    ask(desk, json!({ "ask": "decide", "person": "Test Person", "form": form })).unwrap()["letter"].clone()
}

fn ask(desk: &Desk, question: Value) -> Result<Value, Refusal> {
    desk.answer(question.to_string().as_bytes()).map(|reply| serde_json::to_value(reply).unwrap())
}

fn holds(letter: &Value, versions: &[Vec<u16>], reply: &Value) -> bool {
    let letter: Letter = serde_json::from_str(letter["payload"].as_str().unwrap()).unwrap();
    let rows: Vec<Row> =
        std::iter::once(&letter.row).chain(versions).map(|row| Row::try_from(row.clone()).unwrap()).collect();
    let answers: Vec<bool> = reply["answers"].as_str().unwrap().chars().map(|answer| answer == '1').collect();
    let fingerprint = hex::decode(letter.fingerprint).unwrap().try_into().unwrap();
    let proof = BASE64.decode(reply["proof"].as_str().unwrap()).unwrap();
    assert_eq!(answers.len(), ROWS);
    Checker::new().check(&fingerprint, &rows, &answers, &proof)
        && answers[0] == (letter.answer == Answer::Yes)
}

#[test]
fn a_letter_comes_back_with_proved_answers_and_every_cheat_is_caught() {
    for (desk, examples) in desks() {
        let letter = decide(&desk, &examples[0].0);
        let versions: Vec<Vec<u16>> = examples[1..ROWS].iter().map(|(_, row)| row.clone()).collect();
        let prove = |rehearse: Option<&str>| {
            ask(&desk, json!({ "ask": "prove", "letter": letter, "versions": versions, "rehearse": rehearse }))
        };
        assert!(holds(&letter, &versions, &prove(None).unwrap()));
        for cheat in ["kinder-ai", "turned-answer", "other-people"] {
            assert!(!holds(&letter, &versions, &prove(Some(cheat)).unwrap()), "{cheat} was not caught");
        }
        assert_eq!(prove(Some("refuse")).unwrap_err(), Refusal::Refused);
    }
}

#[test]
fn a_company_answers_only_for_letters_it_signed() {
    let [(quillbrook, loans), (wrenfield, jobs)] = desks().collect::<Vec<_>>().try_into().ok().unwrap();
    let versions = vec![vec![0u16; FACTS]; ROWS - 1];
    let prove = |desk: &Desk, letter: &Value| {
        ask(desk, json!({ "ask": "prove", "letter": letter, "versions": versions }))
    };

    let mut changed = decide(&quillbrook, &loans[0].0);
    changed["payload"] = changed["payload"].as_str().unwrap().replace("Test Person", "Someone Else").into();
    assert_eq!(prove(&quillbrook, &changed).unwrap_err(), Refusal::NotOurLetter);
    assert_eq!(prove(&quillbrook, &decide(&wrenfield, &jobs[0].0)).unwrap_err(), Refusal::NotOurLetter);
}

#[test]
fn a_letter_may_ask_only_so_often() {
    let few = COMPANIES[0].1.replace(r#""questionsADay": 12"#, r#""questionsADay": 1"#);
    let desk = Desk::new(&few, SECRETS[0]).unwrap();
    let form = examples("quillbrook").remove(0).0;
    let letter = decide(&desk, &form);
    let versions = vec![vec![0u16; FACTS]; ROWS - 1];
    let prove = |letter: &Value| ask(&desk, json!({ "ask": "prove", "letter": letter, "versions": versions }));
    // A question that was not well formed costs nothing.
    assert!(ask(&desk, json!({ "ask": "prove", "letter": letter, "versions": [] })).is_err());
    assert!(prove(&letter).is_ok());
    assert_eq!(prove(&letter).unwrap_err(), Refusal::AskedOften(1));
    assert!(prove(&decide(&desk, &form)).is_ok());
}

#[test]
fn a_real_company_decides_for_nobody_who_just_writes_and_never_cheats() {
    let real = COMPANIES[0].1.replace(r#""invented": true,"#, "");
    let desk = Desk::new(&real, SECRETS[0]).unwrap();
    let form = examples("quillbrook").remove(0).0;
    let decide = json!({ "ask": "decide", "person": "Test Person", "form": form });
    assert!(matches!(ask(&desk, decide), Err(Refusal::Unclear(_))));

    // Its own systems decide, and then anyone with the letter can ask.
    let letter = desk.decide("Test Person", form, None).unwrap();
    let versions = vec![vec![0u16; FACTS]; ROWS - 1];
    let prove = |rehearse: Option<&str>| {
        ask(&desk, json!({ "ask": "prove", "letter": letter, "versions": versions, "rehearse": rehearse }))
    };
    assert!(prove(None).is_ok());
    assert!(matches!(prove(Some("kinder-ai")), Err(Refusal::Unclear(_))));
}

#[test]
fn turns_away_what_is_not_a_question() {
    let (desk, examples) = desks().next().unwrap();
    let form = &examples[0].0;
    let letter = decide(&desk, form);
    for question in [
        json!({}),
        json!({ "ask": "decide", "person": "", "form": form }),
        json!({ "ask": "decide", "person": "Test Person", "form": {} }),
        json!({ "ask": "decide", "person": "Test Person", "form": form, "ai": "nobody" }),
        json!({ "ask": "prove", "letter": letter, "versions": [] }),
        json!({ "ask": "prove", "letter": letter, "versions": vec![vec![257u16; FACTS]; ROWS - 1] }),
        json!({ "ask": "prove", "letter": letter, "versions": vec![vec![0u16; FACTS + 1]; ROWS - 1] }),
    ] {
        assert!(matches!(ask(&desk, question), Err(Refusal::Unclear(_))));
    }
}

#[test]
fn a_file_that_could_be_read_in_two_ways_is_refused() {
    let file = COMPANIES[0].1;
    assert!(Company::read(&file.replace("[[2000, 0], [11000, 256]]", "[[2000, 256], [11000, 0]]")).is_err());
    assert!(Company::read(&file.replace("[[2000, 0], [11000, 256]]", "[]")).is_err());
    assert!(Company::read("{}").is_err());
}
