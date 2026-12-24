//! A company's public file, and how a form on it becomes the 28 whole numbers the AI reads.
//!
//! `packages/protocol/src/recipe.ts` does the same in the visitor's browser, which encodes the
//! form on a letter again and compares. `recipe.examples.json` keeps the two equal.

use forty_circuit::{FACTS, Row};
use serde::Deserialize;
use serde_json::{Map, Value};

/// An application form, as someone filled it in: one value for each field.
pub type Form = Map<String, Value>;

/// The parts of the public file a server needs. `company.ts` describes the whole file.
#[derive(Debug, Deserialize)]
pub struct Company {
    pub name: String,
    /// The first letters of every letter's number, such as `QB`.
    pub mark: String,
    /// Made up for a demo, so it decides about anyone and cheats when it is asked to.
    #[serde(default)]
    pub invented: bool,
    /// How many times a day one letter may ask.
    #[serde(rename = "questionsADay")]
    pub questions_a_day: u32,
    fields: Vec<Field>,
    features: Vec<Feature>,
}

#[derive(Debug, Deserialize)]
struct Field {
    id: String,
    #[serde(flatten)]
    kind: Kind,
}

#[derive(Debug, Deserialize)]
#[serde(tag = "kind", rename_all = "kebab-case")]
enum Kind {
    Number { min: u64, max: u64 },
    YesNo {},
    Choice { options: Vec<Choice> },
}

#[derive(Debug, Deserialize)]
struct Choice {
    id: String,
    #[serde(default)]
    reads: Map<String, Value>,
}

#[derive(Debug, Deserialize)]
struct Feature {
    from: Source,
    curve: Vec<(u64, u64)>,
}

/// Where a feature takes its number from. The variants are told apart by their names, so the
/// ones with more names come first.
#[derive(Debug, Deserialize)]
#[serde(untagged, deny_unknown_fields)]
enum Source {
    MonthlyCost {
        #[serde(rename = "monthlyCostOf")]
        cost: Cost,
        #[serde(rename = "yearlyRatePercent")]
        rate: f64,
        #[serde(rename = "yearlyPercentOfPrice")]
        extra: f64,
        of: String,
    },
    Share {
        share: String,
        of: String,
    },
    Is {
        field: String,
        is: String,
    },
    Over {
        field: String,
        over: u64,
    },
    Not {
        field: String,
        #[serde(rename = "not")]
        _not: bool,
    },
    Reads {
        field: String,
        reads: String,
    },
    Field {
        field: String,
    },
    Nothing {
        #[serde(rename = "nothing")]
        _nothing: bool,
    },
}

#[derive(Debug, Deserialize)]
struct Cost {
    loan: String,
    years: String,
    price: String,
    debts: Option<String>,
}

impl Company {
    pub fn read(file: &str) -> Result<Self, String> {
        let company: Self = serde_json::from_str(file).map_err(|error| format!("the company's file: {error}"))?;
        if company.features.len() != FACTS {
            return Err(format!("the company's file does not describe {FACTS} numbers"));
        }
        let rises = |curve: &[(u64, u64)]| curve.is_sorted() && curve.is_sorted_by_key(|point| point.1);
        if company.features.iter().any(|Feature { curve, .. }| curve.is_empty() || !rises(curve)) {
            return Err("a curve in the company's file is empty or goes down".into());
        }
        Ok(company)
    }

    /// The form as the AI reads it, or `None` when it is not a form of this company or a value is
    /// outside its limits.
    pub fn encode(&self, form: &Form) -> Option<Row> {
        if form.len() != self.fields.len() || !self.fields.iter().all(|field| field.allows(form.get(&field.id))) {
            return None;
        }
        let mut row = [0; FACTS];
        for (number, Feature { from, curve }) in row.iter_mut().zip(&self.features) {
            *number = u16::try_from(along(curve, self.value(form, from)?)).ok()?;
        }
        Some(row)
    }

    fn value(&self, form: &Form, from: &Source) -> Option<u64> {
        let number = |id: &str| match form.get(id)? {
            Value::Bool(yes) => Some(u64::from(*yes)),
            value => value.as_u64(),
        };
        match from {
            Source::Nothing { .. } => Some(0),
            Source::Field { field } => number(field),
            Source::Not { field, .. } => Some(u64::from(number(field)? == 0)),
            Source::Is { field, is } => Some((form.get(field)?.as_str()? == is).into()),
            Source::Over { field, over } => Some((number(field)? > *over).into()),
            Source::Reads { field, reads } => {
                let Kind::Choice { options } = &self.fields.iter().find(|candidate| candidate.id == *field)?.kind else {
                    return None;
                };
                let chosen = form.get(field)?.as_str()?;
                options.iter().find(|option| option.id == chosen)?.reads.get(reads)?.as_u64()
            }
            Source::Share { share, of } => rounded(number(share)? * 10_000, number(of)?),
            Source::MonthlyCost { cost, rate, extra, of } => {
                let home = monthly_home_cost(
                    number(&cost.loan)?,
                    number(&cost.years)?,
                    number(&cost.price)?,
                    *rate,
                    *extra,
                );
                let debts = cost.debts.as_ref().map_or(Some(0), |debts| number(debts))? * 100;
                rounded((home + debts) * 10_000, number(of)? * 100)
            }
        }
    }
}

impl Field {
    fn allows(&self, value: Option<&Value>) -> bool {
        match (&self.kind, value) {
            (Kind::Number { min, max }, Some(value)) => {
                value.as_u64().is_some_and(|number| (*min..=*max).contains(&number))
            }
            (Kind::YesNo {}, Some(Value::Bool(_))) => true,
            (Kind::Choice { options }, Some(Value::String(id))) => options.iter().any(|option| option.id == *id),
            _ => false,
        }
    }
}

/// The loan payment, tax and insurance for one month, in cents.
fn monthly_home_cost(amount: u64, years: u64, price: u64, rate_percent: f64, percent_of_price: f64) -> u64 {
    let rate = rate_percent / 1200.0;
    let mut growth = 1.0;
    for _ in 0..years * 12 {
        growth *= 1.0 + rate;
    }
    let payment = ((amount * 100) as f64 * rate * growth) / (growth - 1.0);
    let tax_and_insurance = (price as f64 * percent_of_price) / 12.0;
    (payment + tax_and_insurance + 0.5).floor() as u64
}

/// `top / bottom`, to the nearest whole number.
fn rounded(top: u64, bottom: u64) -> Option<u64> {
    (2 * top + bottom).checked_div(2 * bottom)
}

/// Along the straight lines between the points of a curve.
fn along(curve: &[(u64, u64)], value: u64) -> u64 {
    if value <= curve[0].0 {
        return curve[0].1;
    }
    for pair in curve.windows(2) {
        let [(from_x, from_y), (to_x, to_y)] = [pair[0], pair[1]];
        if value <= to_x {
            return from_y + rounded((value - from_x) * (to_y - from_y), to_x - from_x).unwrap_or(0);
        }
    }
    curve[curve.len() - 1].1
}

#[cfg(test)]
mod tests {
    use serde_json::json;

    use super::*;
    use crate::tests::{COMPANIES, examples};

    #[test]
    fn encodes_exactly_as_the_browser_does() {
        for (id, file) in COMPANIES {
            let company = Company::read(file).unwrap();
            let examples = examples(id);
            assert!(examples.len() >= 200);
            for (index, (form, row)) in examples.iter().enumerate() {
                assert_eq!(company.encode(form).unwrap().as_slice(), row, "{id}, example {index}");
            }
        }
    }

    #[test]
    fn refuses_what_is_not_a_form() {
        let company = Company::read(COMPANIES[0].1).unwrap();
        let (form, _) = examples("quillbrook").remove(0);
        for (field, value) in [
            ("years", json!(0)),
            ("income", json!(0)),
            ("income", json!(5200.5)),
            ("amount", json!(u64::MAX)),
            ("amount", json!(-1)),
            ("neighbourhood", json!("nowhere")),
            ("married", json!("yes")),
            ("shoeSize", json!(41)),
        ] {
            let mut form = form.clone();
            form.insert(field.into(), value);
            assert!(company.encode(&form).is_none(), "{field}");
        }
        let mut form = form;
        form.remove("college");
        assert!(company.encode(&form).is_none());
    }
}
