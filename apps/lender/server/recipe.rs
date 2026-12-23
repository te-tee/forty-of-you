//! The application form, and how it becomes the 28 whole numbers the AI reads.
//!
//! `packages/protocol/src/recipe.ts` is the same recipe for the visitor's browser, which
//! encodes the form on a letter again and compares. `recipe.examples.json` keeps the two equal.

use std::sync::LazyLock;

use forty_circuit::{FACTS, Row};
use serde::{Deserialize, Serialize};

static RECIPE: LazyLock<Recipe> = LazyLock::new(|| {
    serde_json::from_str(include_str!("../../../packages/protocol/src/recipe.json")).expect("the recipe is valid")
});

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct Recipe {
    yearly_rate_percent: f64,
    yearly_tax_and_insurance_percent_of_price: f64,
    older_than: u64,
    neighbourhoods: Vec<Neighbourhood>,
    work: Vec<Work>,
    features: Vec<Feature>,
}

#[derive(Deserialize)]
struct Neighbourhood {
    id: String,
    income: u64,
    empty: u64,
    boarded: u64,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct Work {
    id: String,
    jobless_tenths: u64,
}

#[derive(Deserialize)]
struct Feature {
    id: String,
    curve: Vec<(u64, u64)>,
}

/// See `packages/protocol/src/form.ts` for what each field means.
#[derive(Clone, Debug, Deserialize, Serialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct Form {
    amount: u64,
    years: u64,
    fixed_rate: bool,
    insured: bool,
    cosigner: bool,
    gift: bool,
    price: u64,
    several_homes: bool,
    income: u64,
    debts: u64,
    savings: u64,
    slow_payments: u64,
    late_mortgage: u64,
    mortgage_before: bool,
    bankruptcy: bool,
    unverified: bool,
    sex: Sex,
    origin: Origin,
    age: u64,
    married: bool,
    dependants: u64,
    college: bool,
    neighbourhood: String,
    work: String,
    self_employed: bool,
}

#[derive(Clone, Copy, Debug, Deserialize, PartialEq, Serialize)]
#[serde(rename_all = "lowercase")]
enum Sex {
    Woman,
    Man,
}

#[derive(Clone, Copy, Debug, Deserialize, PartialEq, Serialize)]
#[serde(rename_all = "lowercase")]
enum Origin {
    White,
    Black,
    Hispanic,
}

impl Form {
    /// The form as the AI reads it, or `None` when a value is outside the form's limits.
    pub fn encode(&self) -> Option<Row> {
        let place = RECIPE.neighbourhoods.iter().find(|place| place.id == self.neighbourhood)?;
        let work = RECIPE.work.iter().find(|work| work.id == self.work)?;
        if !self.within_limits() {
            return None;
        }
        let home = self.monthly_home_cost();
        let income = self.income * 100;
        let read = |id: &str| -> u64 {
            match id {
                "loan_share" => rounded(self.amount * 10_000, self.price),
                "housing_share" => rounded(home * 10_000, income),
                "debt_share" => rounded((home + self.debts * 100) * 10_000, income),
                "months" => self.years * 12,
                "fixed_rate" => self.fixed_rate.into(),
                "insured" => self.insured.into(),
                "cosigner" => self.cosigner.into(),
                "gift" => self.gift.into(),
                "income" => self.income,
                "savings" => self.savings,
                "slow_payments" => self.slow_payments,
                "late_mortgage" => self.late_mortgage,
                "no_mortgage_before" => (!self.mortgage_before).into(),
                "bankruptcy" => self.bankruptcy.into(),
                "unverified" => self.unverified.into(),
                "several_homes" => self.several_homes.into(),
                "woman" => (self.sex == Sex::Woman).into(),
                "black" => (self.origin == Origin::Black).into(),
                "hispanic" => (self.origin == Origin::Hispanic).into(),
                "married" => self.married.into(),
                "dependants" => self.dependants,
                "older" => (self.age > RECIPE.older_than).into(),
                "college" => self.college.into(),
                "area_income" => place.income,
                "area_empty" => place.empty,
                "area_boarded" => place.boarded,
                "self_employed" => self.self_employed.into(),
                "jobless_rate" => work.jobless_tenths,
                other => panic!("the recipe reads {other}, which no form has"),
            }
        };
        let mut row = [0; FACTS];
        for (number, feature) in row.iter_mut().zip(&RECIPE.features) {
            *number = along(&feature.curve, read(&feature.id)) as u16;
        }
        Some(row)
    }

    /// The same limits as `LIMITS` in form.ts.
    fn within_limits(&self) -> bool {
        (1_000..=5_000_000).contains(&self.amount)
            && (5..=30).contains(&self.years)
            && (10_000..=10_000_000).contains(&self.price)
            && (100..=1_000_000).contains(&self.income)
            && self.debts <= 1_000_000
            && self.savings <= 100_000_000
            && (1..=6).contains(&self.slow_payments)
            && self.late_mortgage <= 2
            && (18..=110).contains(&self.age)
            && self.dependants <= 20
    }

    /// The loan payment, tax and insurance for one month, in cents.
    fn monthly_home_cost(&self) -> u64 {
        let rate = RECIPE.yearly_rate_percent / 1200.0;
        let mut growth = 1.0;
        for _ in 0..self.years * 12 {
            growth *= 1.0 + rate;
        }
        let payment = ((self.amount * 100) as f64 * rate * growth) / (growth - 1.0);
        let tax_and_insurance = (self.price as f64 * RECIPE.yearly_tax_and_insurance_percent_of_price) / 12.0;
        (payment + tax_and_insurance + 0.5).floor() as u64
    }
}

/// `top / bottom`, to the nearest whole number.
fn rounded(top: u64, bottom: u64) -> u64 {
    (2 * top + bottom) / (2 * bottom)
}

fn along(curve: &[(u64, u64)], value: u64) -> u64 {
    if value <= curve[0].0 {
        return curve[0].1;
    }
    for pair in curve.windows(2) {
        let [(from_x, from_y), (to_x, to_y)] = [pair[0], pair[1]];
        if value <= to_x {
            return from_y + rounded((value - from_x) * (to_y - from_y), to_x - from_x);
        }
    }
    curve[curve.len() - 1].1
}

#[cfg(test)]
mod tests {
    use super::*;

    #[derive(Deserialize)]
    struct Example {
        form: Form,
        row: Vec<u16>,
    }

    #[test]
    fn encodes_exactly_as_the_browser_does() {
        let examples: Vec<Example> =
            serde_json::from_str(include_str!("../../../packages/protocol/src/recipe.examples.json")).unwrap();
        assert!(examples.len() >= 200);
        for (index, Example { form, row }) in examples.iter().enumerate() {
            assert_eq!(form.encode().unwrap().as_slice(), row, "example {index}");
        }
    }

    #[test]
    fn refuses_values_outside_the_form() {
        let example: Vec<Example> =
            serde_json::from_str(include_str!("../../../packages/protocol/src/recipe.examples.json")).unwrap();
        let form = &example[0].form;
        assert!(Form { years: 0, ..form.clone() }.encode().is_none());
        assert!(Form { income: 0, ..form.clone() }.encode().is_none());
        assert!(Form { amount: u64::MAX, ..form.clone() }.encode().is_none());
        assert!(Form { neighbourhood: "nowhere".into(), ..form.clone() }.encode().is_none());
    }
}
