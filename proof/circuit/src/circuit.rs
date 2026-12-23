//! The statement: "the model behind this fingerprint gives exactly these answers for these
//! rows", proved without showing the model.
//!
//! How the grid is laid out, with one block of 31 lines per row of facts:
//!
//! | line    | `weight` (8 columns)  | `sum` (8 columns)       | `fact`     | `limb`                    |
//! |---------|-----------------------|-------------------------|------------|---------------------------|
//! | 0       | bias                  | 0                       | 256        | size of each unit's sum,  |
//! | 1 to 28 | one fact's weights    | running sums            | the fact   | cut into 10-bit pieces,   |
//! | 29      | output weights        | the units' final sums   | the answer | then the score's size     |
//! | 30      | the constant          | 1 where a sum is not negative |      |                           |
//!
//! A last region reads the weights once more, cuts them into pieces, packs them and hashes
//! them. Copy constraints tie every block to that one set of weights.

use ff::{Field, PrimeField};
use halo2_gadgets::poseidon::{
    Hash, Pow5Chip, Pow5Config,
    primitives::{self as poseidon, ConstantLength, P128Pow5T3},
};
use halo2_proofs::{
    circuit::{AssignedCell, Layouter, Region, SimpleFloorPlanner, Value},
    plonk::{
        Advice, Circuit, Column, ConstraintSystem, Constraints, Error, Expression, Fixed, Instance, Selector,
        TableColumn, VirtualCells,
    },
    poly::Rotation,
};
use pasta_curves::Fp;

use crate::model::{FACTS, HIDDEN, ONE, OUTPUT_ROW, Row, WEIGHT_ROWS};

/// You, forty versions of who you are, and forty of what you ask for.
pub const ROWS: usize = 81;

/// The grid has 2^12 lines.
pub(crate) const K: u32 = 12;

/// Every size check cuts a number into pieces of this many bits.
const LIMB_BITS: usize = 10;
/// A unit's sum has to fit in 3 pieces, and the score in 5.
const SUM_LIMBS: usize = 3;
const SCORE_LIMBS: usize = 5;
/// A weight, moved up so it is never negative, has to fit in 2 pieces.
const WEIGHT_LIMBS: usize = 2;
const WEIGHT_BITS: usize = WEIGHT_LIMBS * LIMB_BITS;

/// The line of a block that holds the units' final sums.
const END: i32 = OUTPUT_ROW as i32;
/// Lines one row of weights takes in the sealing region.
const SEAL_STEP: usize = HIDDEN * WEIGHT_LIMBS;

/// The hash takes one packed number per row of weights, and the salt.
const HASH_INPUTS: usize = WEIGHT_ROWS + 1;

/// The public numbers: the fingerprint, then for each row its answer and its facts.
pub(crate) fn public_inputs(fingerprint: Fp, rows: &[Row], answers: &[bool]) -> Vec<Fp> {
    let mut public = vec![fingerprint];
    for (row, answer) in rows.iter().zip(answers) {
        public.push(Fp::from(u64::from(*answer)));
        public.extend(row.iter().map(|fact| Fp::from(u64::from(*fact))));
    }
    public
}

const fn public_answer(row: usize) -> usize {
    1 + row * (FACTS + 1)
}

fn field(value: i64) -> Fp {
    let size = Fp::from(value.unsigned_abs());
    if value < 0 { -size } else { size }
}

fn two_to(bits: usize) -> Fp {
    Fp::from(2).pow_vartime([bits as u64])
}

/// The fingerprint of a model: a Poseidon hash of its weights and a secret salt.
pub(crate) fn fingerprint(table: &[[i64; HIDDEN]; WEIGHT_ROWS], salt: Fp) -> Fp {
    let mut message = [salt; HASH_INPUTS];
    for (packed, weights) in message.iter_mut().zip(table) {
        *packed = weights.iter().enumerate().fold(Fp::ZERO, |sum, (unit, weight)| {
            sum + (field(*weight) + two_to(WEIGHT_BITS - 1)) * two_to(unit * WEIGHT_BITS)
        });
    }
    poseidon::Hash::<_, P128Pow5T3, ConstantLength<HASH_INPUTS>, 3, 2>::init().hash(message)
}

#[derive(Clone, Debug)]
pub struct Config {
    weight: [Column<Advice>; HIDDEN],
    sum: [Column<Advice>; HIDDEN],
    fact: Column<Advice>,
    limb: Column<Advice>,
    public: Column<Instance>,
    starts: Selector,
    adds: Selector,
    ends: Selector,
    packs: Selector,
    /// This limb line is followed by the rest of the same number.
    cuts: Selector,
    /// This limb line is the number's last piece.
    closes: Selector,
    small: TableColumn,
    poseidon: Pow5Config<Fp, 3, 2>,
}

/// The secret numbers, or nothing when only the keys are being made.
#[derive(Clone)]
pub(crate) struct Forty {
    pub table: Value<[[i64; HIDDEN]; WEIGHT_ROWS]>,
    pub salt: Value<Fp>,
    pub rows: Value<Vec<Row>>,
}

impl Forty {
    pub fn empty() -> Self {
        Self { table: Value::unknown(), salt: Value::unknown(), rows: Value::unknown() }
    }
}

impl Circuit<Fp> for Forty {
    type Config = Config;
    type FloorPlanner = SimpleFloorPlanner;

    fn without_witnesses(&self) -> Self {
        Self::empty()
    }

    fn configure(meta: &mut ConstraintSystem<Fp>) -> Config {
        let weight = std::array::from_fn(|_| meta.advice_column());
        let sum: [Column<Advice>; HIDDEN] = std::array::from_fn(|_| meta.advice_column());
        let fact = meta.advice_column();
        let limb = meta.advice_column();
        let public = meta.instance_column();
        for column in weight.iter().chain([&fact, &sum[0]]) {
            meta.enable_equality(*column);
        }
        meta.enable_equality(public);

        // The hash uses the weight columns, on lines the weights leave free.
        let rc_a: [Column<Fixed>; 3] = std::array::from_fn(|_| meta.fixed_column());
        let rc_b: [Column<Fixed>; 3] = std::array::from_fn(|_| meta.fixed_column());
        meta.enable_constant(rc_b[0]);
        let poseidon =
            Pow5Chip::configure::<P128Pow5T3>(meta, [weight[0], weight[1], weight[2]], weight[3], rc_a, rc_b);

        let [starts, adds, ends, packs] = std::array::from_fn(|_| meta.selector());
        let [cuts, closes] = std::array::from_fn(|_| meta.complex_selector());
        let small = meta.lookup_table_column();

        meta.lookup(|meta| {
            let here = meta.query_advice(limb, Rotation::cur());
            let rest = meta.query_advice(limb, Rotation::next());
            let cuts = meta.query_selector(cuts);
            let closes = meta.query_selector(closes);
            let piece = here.clone() - rest * two_to(LIMB_BITS);
            vec![(cuts * piece + closes * here, small)]
        });

        let one = || Expression::Constant(Fp::ONE);
        let number = |value: Fp| Expression::Constant(value);
        let at = |meta: &mut VirtualCells<'_, Fp>, column, line| meta.query_advice(column, Rotation(line));

        meta.create_gate("sums start at zero, with the bias", |meta| {
            let mut rules = vec![at(meta, fact, 0) - number(Fp::from(ONE as u64))];
            rules.extend(sum.iter().map(|column| at(meta, *column, 0)));
            Constraints::with_selector(meta.query_selector(starts), rules)
        });

        meta.create_gate("each line adds weight times fact", |meta| {
            let fact = at(meta, fact, 0);
            let rules: Vec<_> = (0..HIDDEN)
                .map(|unit| {
                    let before = at(meta, sum[unit], 0);
                    let after = at(meta, sum[unit], 1);
                    after - before - at(meta, weight[unit], 0) * fact.clone()
                })
                .collect();
            Constraints::with_selector(meta.query_selector(adds), rules)
        });

        meta.create_gate("the score and the answer", |meta| {
            let mut rules = Vec::new();
            let mut score = number(Fp::ZERO);
            for unit in 0..HIDDEN {
                let total = at(meta, sum[unit], 0);
                let positive = at(meta, sum[unit], 1);
                // The size check only passes for a number that is not negative, so `positive`
                // has to say which side of zero the sum is on.
                let size = at(meta, limb, (unit * SUM_LIMBS) as i32 - END);
                rules.push(positive.clone() * (positive.clone() - one()));
                rules.push(size - (positive.clone() + positive.clone() - one()) * total.clone());
                score = score + at(meta, weight[unit], 0) * positive * total;
                score = score + at(meta, weight[unit], 1) * Fp::from((ONE * ONE) as u64);
            }
            let yes = at(meta, fact, 0);
            let size = at(meta, limb, (HIDDEN * SUM_LIMBS) as i32 - END);
            rules.push(yes.clone() * (yes.clone() - one()));
            // Yes: the score is 0 or more. No: it is -1 or less.
            rules.push(size - (yes.clone() + yes.clone() - one()) * score + (one() - yes));
            Constraints::with_selector(meta.query_selector(ends), rules)
        });

        meta.create_gate("a row of weights, packed into one number", |meta| {
            let mut packed = number(Fp::ZERO);
            let mut rules = Vec::new();
            for unit in 0..HIDDEN {
                let raised = at(meta, limb, (unit * WEIGHT_LIMBS) as i32);
                rules.push(raised.clone() - at(meta, weight[unit], 0) - number(two_to(WEIGHT_BITS - 1)));
                packed = packed + raised * two_to(unit * WEIGHT_BITS);
            }
            rules.push(packed - at(meta, sum[0], 0));
            Constraints::with_selector(meta.query_selector(packs), rules)
        });

        Config { weight, sum, fact, limb, public, starts, adds, ends, packs, cuts, closes, small, poseidon }
    }

    fn synthesize(&self, config: Config, mut layouter: impl Layouter<Fp>) -> Result<(), Error> {
        layouter.assign_table(
            || "numbers under 1024",
            |mut table| {
                for value in 0..1usize << LIMB_BITS {
                    table.assign_cell(|| "small", config.small, value, || Value::known(Fp::from(value as u64)))?;
                }
                Ok(())
            },
        )?;

        let mut weights: Option<Weights> = None;
        for row in 0..ROWS {
            let (cells, answer) =
                layouter.assign_region(|| format!("version {row}"), |mut region| self.block(&config, &mut region, row, &weights))?;
            layouter.constrain_instance(answer.cell(), config.public, public_answer(row))?;
            weights.get_or_insert(cells);
        }
        let weights = weights.expect("there is at least one row");

        let (packed, salt) = layouter.assign_region(
            || "seal",
            |mut region| {
                let packed = self.pack(&config, &mut region, &weights)?;
                let line = WEIGHT_ROWS * SEAL_STEP;
                let salt = region.assign_advice(|| "salt", config.weight[0], line, || self.salt)?;
                Ok((packed, salt))
            },
        )?;
        let message: [AssignedCell<Fp, Fp>; HASH_INPUTS] =
            packed.into_iter().chain([salt]).collect::<Vec<_>>().try_into().expect("one number per row and the salt");
        let chip = Pow5Chip::construct(config.poseidon.clone());
        let hash = Hash::<_, _, P128Pow5T3, ConstantLength<HASH_INPUTS>, 3, 2>::init(chip, layouter.namespace(|| "hash"))?;
        let fingerprint = hash.hash(layouter.namespace(|| "fingerprint"), message)?;
        layouter.constrain_instance(fingerprint.cell(), config.public, 0)
    }
}

type Weights = Vec<[AssignedCell<Fp, Fp>; HIDDEN]>;

impl Forty {
    /// One version: its facts, its answer, and everything in between.
    fn block(
        &self,
        config: &Config,
        region: &mut Region<'_, Fp>,
        row: usize,
        first: &Option<Weights>,
    ) -> Result<(Weights, AssignedCell<Fp, Fp>), Error> {
        config.starts.enable(region, 0)?;
        config.ends.enable(region, OUTPUT_ROW)?;

        let mut weights = Vec::with_capacity(WEIGHT_ROWS);
        for line in 0..WEIGHT_ROWS {
            let cells = array(|unit| match first {
                Some(first) => first[line][unit].copy_advice(|| "weight", region, config.weight[unit], line),
                None => region.assign_advice(
                    || "weight",
                    config.weight[unit],
                    line,
                    || self.table.map(|table| field(table[line][unit])),
                ),
            })?;
            weights.push(cells);
        }

        let mut sums = [Value::known(0i64); HIDDEN];
        for line in 0..=OUTPUT_ROW {
            for unit in 0..HIDDEN {
                region.assign_advice(|| "sum", config.sum[unit], line, || sums[unit].map(field))?;
            }
            if line == OUTPUT_ROW {
                break;
            }
            config.adds.enable(region, line)?;
            let fact = if line == 0 {
                region.assign_advice(|| "one", config.fact, 0, || Value::known(field(ONE)))?;
                Value::known(ONE)
            } else {
                let place = public_answer(row) + line;
                region.assign_advice_from_instance(|| "fact", config.public, place, config.fact, line)?;
                self.rows.as_ref().map(|rows| i64::from(rows[row][line - 1]))
            };
            for (unit, sum) in sums.iter_mut().enumerate() {
                *sum = *sum + fact.zip(self.table).map(|(fact, table)| fact * table[line][unit]);
            }
        }

        let mut score = self.table.map(|table| table[OUTPUT_ROW + 1].iter().sum::<i64>() * ONE * ONE);
        for (unit, sum) in sums.iter().enumerate() {
            region.assign_advice(
                || "is not negative",
                config.sum[unit],
                OUTPUT_ROW + 1,
                || sum.map(|sum| Fp::from(u64::from(sum >= 0))),
            )?;
            config.cut(region, unit * SUM_LIMBS, SUM_LIMBS, sum.map(i64::unsigned_abs))?;
            score = score + sum.zip(self.table).map(|(sum, table)| sum.max(0) * table[OUTPUT_ROW][unit]);
        }

        let answer = region.assign_advice(
            || "answer",
            config.fact,
            OUTPUT_ROW,
            || score.map(|score| Fp::from(u64::from(score >= 0))),
        )?;
        let size = score.map(|score| if score >= 0 { score as u64 } else { (-1 - score) as u64 });
        config.cut(region, HIDDEN * SUM_LIMBS, SCORE_LIMBS, size)?;
        Ok((weights, answer))
    }

    /// Packs each row of weights into one number, after checking the size of every weight.
    fn pack(
        &self,
        config: &Config,
        region: &mut Region<'_, Fp>,
        weights: &Weights,
    ) -> Result<Vec<AssignedCell<Fp, Fp>>, Error> {
        let mut packed = Vec::with_capacity(WEIGHT_ROWS);
        for (index, cells) in weights.iter().enumerate() {
            let line = index * SEAL_STEP;
            config.packs.enable(region, line)?;
            let mut total = Value::known(Fp::ZERO);
            for (unit, cell) in cells.iter().enumerate() {
                cell.copy_advice(|| "weight", region, config.weight[unit], line)?;
                let raised = self.table.map(|table| (table[index][unit] + (1 << (WEIGHT_BITS - 1))) as u64);
                config.cut(region, line + unit * WEIGHT_LIMBS, WEIGHT_LIMBS, raised)?;
                total = total + raised.map(|raised| Fp::from(raised) * two_to(unit * WEIGHT_BITS));
            }
            packed.push(region.assign_advice(|| "packed", config.sum[0], line, || total)?);
        }
        Ok(packed)
    }
}

impl Config {
    /// Shows that a number fits in `limbs` pieces of 10 bits.
    fn cut(&self, region: &mut Region<'_, Fp>, line: usize, limbs: usize, value: Value<u64>) -> Result<(), Error> {
        for index in 0..limbs {
            let rest = value.map(|value| Fp::from(value >> (index * LIMB_BITS)));
            region.assign_advice(|| "limb", self.limb, line + index, || rest)?;
            let selector = if index + 1 == limbs { self.closes } else { self.cuts };
            selector.enable(region, line + index)?;
        }
        Ok(())
    }
}

fn array<T, const N: usize>(mut make: impl FnMut(usize) -> Result<T, Error>) -> Result<[T; N], Error> {
    let items = (0..N).map(&mut make).collect::<Result<Vec<_>, _>>()?;
    Ok(items.try_into().unwrap_or_else(|_| unreachable!("made exactly N items")))
}

/// Reads a field element from its 32 bytes, or nothing when the bytes are not in range.
pub(crate) fn from_bytes(bytes: &[u8; 32]) -> Option<Fp> {
    Option::from(Fp::from_repr(*bytes))
}
