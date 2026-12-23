use forty_circuit::Checker;
use serde_json::{Value, json};

use super::*;

/// The test lender: a real one, whose secret is public. See apps/lender/test-lender/.
const SECRET: &str = include_str!("../test-lender/secret.txt");
const EXAMPLES: &str = include_str!("../../../packages/protocol/src/recipe.examples.json");

fn form(index: usize) -> Value {
    serde_json::from_str::<Vec<Value>>(EXAMPLES).unwrap()[index]["form"].clone()
}

fn ask(lender: &Lender, question: Value) -> Result<Value, Refusal> {
    lender.answer(question.to_string().as_bytes()).map(|reply| serde_json::to_value(reply).unwrap())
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
    let lender = Lender::new(SECRET).unwrap();
    let letter =
        ask(&lender, json!({ "ask": "decide", "person": "Test Person", "form": form(0) })).unwrap()["letter"].clone();
    let versions: Vec<Vec<u16>> = (1..ROWS)
        .map(|index| {
            let form: Form = serde_json::from_value(form(index)).unwrap();
            form.encode().unwrap().to_vec()
        })
        .collect();
    let prove = |rehearse: Option<&str>| {
        ask(&lender, json!({ "ask": "prove", "letter": letter, "versions": versions, "rehearse": rehearse }))
    };
    assert!(holds(&letter, &versions, &prove(None).unwrap()));
    for cheat in ["kinder-ai", "turned-answer", "other-people"] {
        assert!(!holds(&letter, &versions, &prove(Some(cheat)).unwrap()), "{cheat} was not caught");
    }
    assert_eq!(prove(Some("refuse")).unwrap_err(), Refusal::Refused);
}

#[test]
fn answers_only_for_letters_it_signed() {
    let lender = Lender::new(SECRET).unwrap();
    let letter = ask(&lender, json!({ "ask": "decide", "person": "Test Person", "form": form(0) })).unwrap();
    let mut letter = letter["letter"].clone();
    let payload = letter["payload"].as_str().unwrap().replace("Test Person", "Someone Else");
    letter["payload"] = payload.into();
    let versions = vec![vec![0u16; FACTS]; ROWS - 1];
    let refused = ask(&lender, json!({ "ask": "prove", "letter": letter, "versions": versions }));
    assert_eq!(refused.unwrap_err(), Refusal::NotOurLetter);
}

#[test]
fn turns_away_what_is_not_a_question() {
    let lender = Lender::new(SECRET).unwrap();
    let letter = ask(&lender, json!({ "ask": "decide", "person": "Test Person", "form": form(0) })).unwrap();
    let letter = &letter["letter"];
    for question in [
        json!({}),
        json!({ "ask": "decide", "person": "", "form": form(0) }),
        json!({ "ask": "decide", "person": "Test Person", "form": form(0), "ai": "nobody" }),
        json!({ "ask": "prove", "letter": letter, "versions": [] }),
        json!({ "ask": "prove", "letter": letter, "versions": vec![vec![257u16; FACTS]; ROWS - 1] }),
        json!({ "ask": "prove", "letter": letter, "versions": vec![vec![0u16; FACTS + 1]; ROWS - 1] }),
    ] {
        assert!(matches!(ask(&lender, question), Err(Refusal::Unclear(_))));
    }
}
