//! What a company answers when it is asked, apart from how the question arrives.

use std::time::Instant;

use base64::{Engine, prelude::BASE64_URL_SAFE_NO_PAD as BASE64};
use forty_circuit::{FACTS, Model, Prover, ROWS, Row, Salt, seal};
use getrandom::SysRng;
use rand_core::UnwrapErr;
use serde::{Deserialize, Serialize};

use crate::form::{Company, Form};
use crate::limit::Limit;
use crate::letter::{Answer, Letter, Pen, SignedLetter};

const LONGEST_NAME: usize = 60;

/// What only the company knows, as one line of base64. `npm run secret` makes it.
#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct Secret {
    /// The private half of the key that signs letters.
    signing_key: String,
    /// The newest AI comes last, and decides unless someone asks for an older one.
    ais: Vec<SecretAi>,
}

#[derive(Deserialize)]
struct SecretAi {
    id: String,
    name: String,
    /// 64 random bytes, so that nobody can guess the AI from its fingerprint.
    salt: String,
    model: Model,
}

struct Ai {
    id: String,
    name: String,
    fingerprint: String,
    salt: Salt,
    model: Model,
}

#[derive(Deserialize)]
#[serde(tag = "ask", rename_all = "camelCase")]
enum Question {
    /// Decide on an application.
    Decide {
        person: String,
        form: Form,
        /// Which AI decides. The newest one, when this is left out.
        #[serde(default)]
        ai: Option<String>,
    },
    /// Answer for eighty versions of the person a letter is about.
    Prove {
        letter: SignedLetter,
        versions: Vec<Vec<u16>>,
        #[serde(default)]
        rehearse: Option<Cheat>,
    },
}

/// Ways to cheat on purpose, so that anyone can watch the check catch them.
#[derive(Clone, Copy, Debug, Deserialize, PartialEq)]
#[serde(rename_all = "kebab-case")]
enum Cheat {
    /// Answer with a kinder AI than the one that wrote the letter.
    KinderAi,
    /// Turn one answer around after the proof is made.
    TurnedAnswer,
    /// Answer about other people.
    OtherPeople,
    /// Do not answer.
    Refuse,
}

#[derive(Debug, Serialize)]
#[serde(untagged)]
pub enum Reply {
    Decided {
        letter: SignedLetter,
    },
    #[serde(rename_all = "camelCase")]
    Proved {
        /// One character per row, `1` for yes. The first row is the letter's own.
        answers: String,
        proof: String,
        prove_ms: u64,
    },
}

/// What anyone may know about the company. This is what it lodges with the witnesses.
#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Public {
    company: String,
    letter_key: String,
    ais: Vec<PublicAi>,
}

#[derive(Debug, Serialize)]
struct PublicAi {
    id: String,
    name: String,
    fingerprint: String,
}

#[derive(Debug, PartialEq)]
pub enum Refusal {
    /// The question was not well formed.
    Unclear(&'static str),
    /// The letter is not one this company signed with an AI it still holds.
    NotOurLetter,
    /// The company chose not to answer.
    Refused,
    /// This letter has had all of its questions for a day.
    AskedOften(u32),
    /// Something went wrong here.
    Broken,
}

impl Refusal {
    pub fn status(&self) -> u16 {
        match self {
            Refusal::Unclear(_) => 400,
            Refusal::NotOurLetter | Refusal::Refused => 403,
            Refusal::AskedOften(_) => 429,
            Refusal::Broken => 500,
        }
    }

    pub fn code(&self) -> &'static str {
        match self {
            Refusal::Unclear(_) => "unclear",
            Refusal::NotOurLetter => "not-our-letter",
            Refusal::Refused => "refused",
            Refusal::AskedOften(_) => "asked-often",
            Refusal::Broken => "broken",
        }
    }

    pub fn message(&self, company: &str) -> String {
        match self {
            Refusal::Unclear(what) => (*what).into(),
            Refusal::NotOurLetter => {
                format!("{company} did not sign this letter, or no longer keeps the AI that wrote it.")
            }
            Refusal::Refused => format!("{company} does not answer this."),
            Refusal::AskedOften(times) => {
                format!("{company} answers each letter {times} times a day, and this one has asked that often.")
            }
            Refusal::Broken => format!("{company} could not answer just now."),
        }
    }
}

pub struct Desk {
    company: Company,
    ais: Vec<Ai>,
    pen: Pen,
    prover: Prover,
    limit: Limit,
}

impl Desk {
    /// Reads the company's public file and its secret, and gets the prover ready, which takes a moment.
    pub fn new(file: &str, secret: &str) -> Result<Self, String> {
        let company = Company::read(file)?;
        let bytes = BASE64.decode(secret.trim()).map_err(|_| "the secret is not base64")?;
        let secret: Secret = serde_json::from_slice(&bytes).map_err(|error| format!("the secret: {error}"))?;
        let ais = secret.ais.into_iter().map(Ai::open).collect::<Result<Vec<_>, _>>()?;
        if ais.is_empty() {
            return Err("the secret holds no AI".into());
        }
        let limit = Limit::new(company.questions_a_day);
        Ok(Self { company, ais, pen: Pen::new(&secret.signing_key)?, prover: Prover::new(), limit })
    }

    pub fn name(&self) -> &str {
        &self.company.name
    }

    pub fn public(&self) -> Public {
        let ais = self.ais.iter();
        let ais = ais.map(|Ai { id, name, fingerprint, .. }| PublicAi {
            id: id.clone(),
            name: name.clone(),
            fingerprint: fingerprint.clone(),
        });
        Public { company: self.company.name.clone(), letter_key: self.pen.public_key(), ais: ais.collect() }
    }

    /// Answers one question from anyone, given as JSON.
    pub fn answer(&self, question: &[u8]) -> Result<Reply, Refusal> {
        match serde_json::from_slice(question) {
            // A real company decides about people who applied to it, in its own systems.
            Ok(Question::Decide { .. } | Question::Prove { rehearse: Some(_), .. }) if !self.company.invented => {
                Err(Refusal::Unclear("Only a company made up for a demo does this."))
            }
            Ok(Question::Decide { person, form, ai }) => {
                self.decide(&person, form, ai.as_deref()).map(|letter| Reply::Decided { letter })
            }
            Ok(Question::Prove { letter, versions, rehearse }) => self.prove(&letter, versions, rehearse),
            Err(_) => Err(Refusal::Unclear("The question is not in the right form.")),
        }
    }

    /// Decides on an application and signs the letter. The newest AI decides, unless `ai` names another.
    pub fn decide(&self, person: &str, form: Form, ai: Option<&str>) -> Result<SignedLetter, Refusal> {
        let person = person.trim();
        if person.is_empty() || person.chars().count() > LONGEST_NAME || person.chars().any(char::is_control) {
            return Err(Refusal::Unclear("The name is missing or too long."));
        }
        let unclear = Refusal::Unclear("Something on the form is missing or outside its limits.");
        let row = self.company.encode(&form).ok_or(unclear)?;
        let ai = match ai {
            Some(id) => self.ais.iter().find(|ai| ai.id == id).ok_or(Refusal::Unclear("There is no such AI."))?,
            None => self.ais.last().expect("a company has an AI"),
        };
        let now = jiff::Timestamp::now().round(jiff::Unit::Second).map_err(|_| Refusal::Broken)?;
        let letter = Letter {
            version: 1,
            id: format!("{}-{}", self.company.mark, hex::encode_upper(&random_bytes()[..4])),
            company: self.company.name.clone(),
            person: person.into(),
            decided_at: now.to_string(),
            ai: ai.name.clone(),
            fingerprint: ai.fingerprint.clone(),
            form,
            row: row.to_vec(),
            answer: if ai.model.answer(&row) { Answer::Yes } else { Answer::No },
        };
        Ok(self.pen.sign(&letter))
    }

    fn prove(
        &self,
        letter: &SignedLetter,
        versions: Vec<Vec<u16>>,
        rehearse: Option<Cheat>,
    ) -> Result<Reply, Refusal> {
        let letter = self.pen.read(letter).ok_or(Refusal::NotOurLetter)?;
        let ai = self.ais.iter().find(|ai| ai.fingerprint == letter.fingerprint).ok_or(Refusal::NotOurLetter)?;
        if versions.len() != ROWS - 1 {
            return Err(Refusal::Unclear("A question holds eighty versions."));
        }
        let mut rows = std::iter::once(letter.row)
            .chain(versions)
            .map(|row| Row::try_from(row).ok().filter(|row| row.iter().all(|fact| *fact <= 256)))
            .collect::<Option<Vec<Row>>>()
            .ok_or(Refusal::Unclear("A version holds 28 numbers from 0 to 256."))?;

        let mut model = ai.model.clone();
        match rehearse {
            Some(Cheat::Refuse) => return Err(Refusal::Refused),
            Some(Cheat::KinderAi) => model.constant = (model.constant + 512).min(4095),
            Some(Cheat::OtherPeople) => rows[1..].fill([128; FACTS]),
            Some(Cheat::TurnedAnswer) | None => {}
        }
        if !self.limit.allows(&letter.id, Instant::now()) {
            return Err(Refusal::AskedOften(self.company.questions_a_day));
        }

        let start = Instant::now();
        let mut proved =
            self.prover.prove(&model, ai.salt, &rows, UnwrapErr(SysRng)).map_err(|_| Refusal::Broken)?;
        if rehearse == Some(Cheat::TurnedAnswer) {
            let last = proved.answers.last_mut().expect("there are answers");
            *last = !*last;
        }
        Ok(Reply::Proved {
            answers: proved.answers.iter().map(|yes| if *yes { '1' } else { '0' }).collect(),
            proof: BASE64.encode(proved.proof),
            prove_ms: start.elapsed().as_millis() as u64,
        })
    }
}

impl Ai {
    fn open(SecretAi { id, name, salt, model }: SecretAi) -> Result<Self, String> {
        let salt = BASE64.decode(salt).ok().and_then(|salt| <[u8; 64]>::try_from(salt).ok());
        let salt = Salt::from_random(&salt.ok_or("a salt is 64 bytes")?);
        let fingerprint = hex::encode(seal(&model, salt).map_err(|error| error.to_string())?);
        Ok(Self { id, name, fingerprint, salt, model })
    }
}

fn random_bytes() -> [u8; 32] {
    let mut bytes = [0; 32];
    getrandom::fill(&mut bytes).expect("the computer has randomness");
    bytes
}
