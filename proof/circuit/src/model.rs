//! The scoring model, in whole numbers, exactly as the circuit sees it.
//!
//! One hidden layer of eight units. Every fact is a whole number from 0 to 256, standing for
//! 0 to 1, and every weight is a whole number standing for 1/256th. The lender decides with
//! this arithmetic too, so there is nothing to round and nothing to disagree about.

use serde::{Deserialize, Serialize};

/// Facts the model can read.
pub const FACTS: usize = 28;
/// Units in the hidden layer.
pub const HIDDEN: usize = 8;
/// What 1 is, in the model's whole numbers.
pub const ONE: i64 = 256;
/// Rows in the weight table: the bias, one per fact, the output weights, and the constant.
pub const WEIGHT_ROWS: usize = FACTS + 3;

pub(crate) const BIAS_ROW: usize = 0;
pub(crate) const OUTPUT_ROW: usize = FACTS + 1;
pub(crate) const CONSTANT_ROW: usize = FACTS + 2;

/// Weights stay below this in size, so that a sealed model has one reading only.
pub const WEIGHT_LIMIT: i64 = 1 << 12;

/// One application, encoded: every fact as a whole number from 0 to 256.
pub type Row = [u16; FACTS];

/// The numbers the lender keeps to itself.
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
pub struct Model {
    /// One row per fact, one column per hidden unit.
    pub facts: Vec<[i32; HIDDEN]>,
    pub bias: [i32; HIDDEN],
    pub output: [i32; HIDDEN],
    pub constant: i32,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum ModelError {
    /// The model must read exactly [`FACTS`] facts.
    WrongShape,
    /// A weight is [`WEIGHT_LIMIT`] or more in size.
    WeightTooLarge,
}

impl std::fmt::Display for ModelError {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        match self {
            ModelError::WrongShape => write!(f, "the model must have {FACTS} rows of facts"),
            ModelError::WeightTooLarge => write!(f, "every weight must be under {WEIGHT_LIMIT} in size"),
        }
    }
}

impl std::error::Error for ModelError {}

impl Model {
    /// The weights as one table, in the order they are sealed.
    pub fn table(&self) -> Result<[[i64; HIDDEN]; WEIGHT_ROWS], ModelError> {
        if self.facts.len() != FACTS {
            return Err(ModelError::WrongShape);
        }
        let mut table = [[0i64; HIDDEN]; WEIGHT_ROWS];
        table[BIAS_ROW] = self.bias.map(i64::from);
        for (row, weights) in table[1..=FACTS].iter_mut().zip(&self.facts) {
            *row = weights.map(i64::from);
        }
        table[OUTPUT_ROW] = self.output.map(i64::from);
        table[CONSTANT_ROW][0] = i64::from(self.constant);
        if table.iter().flatten().any(|weight| weight.abs() >= WEIGHT_LIMIT) {
            return Err(ModelError::WeightTooLarge);
        }
        Ok(table)
    }

    /// The model's score for one application. Zero or more is a yes.
    pub fn score(&self, row: &Row) -> i64 {
        let mut score = i64::from(self.constant) * ONE * ONE;
        for unit in 0..HIDDEN {
            let mut sum = i64::from(self.bias[unit]) * ONE;
            for (fact, weights) in row.iter().zip(&self.facts) {
                sum += i64::from(*fact) * i64::from(weights[unit]);
            }
            score += i64::from(self.output[unit]) * sum.max(0);
        }
        score
    }

    /// Yes or no.
    pub fn answer(&self, row: &Row) -> bool {
        self.score(row) >= 0
    }
}
