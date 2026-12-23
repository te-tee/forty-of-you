use getrandom::SysRng;
use rand_core::{Rng, UnwrapErr};

use super::*;
use crate::model::HIDDEN;

fn random() -> UnwrapErr<SysRng> {
    UnwrapErr(SysRng)
}

fn between(low: i64, high: i64) -> i64 {
    low + (random().next_u64() % (high - low + 1) as u64) as i64
}

fn some_model() -> Model {
    let weights = || std::array::from_fn(|_| between(-600, 600) as i32);
    Model { facts: (0..FACTS).map(|_| weights()).collect(), bias: weights(), output: weights(), constant: between(-200, 200) as i32 }
}

fn some_rows() -> Vec<Row> {
    (0..ROWS).map(|_| std::array::from_fn(|_| between(0, 256) as u16)).collect()
}

fn some_salt() -> Salt {
    let mut bytes = [0; 64];
    random().fill_bytes(&mut bytes);
    Salt::from_random(&bytes)
}

#[test]
fn an_honest_proof_passes_and_every_lie_fails() {
    let (prover, checker) = (Prover::new(), Checker::new());
    let (model, salt, rows) = (some_model(), some_salt(), some_rows());
    let sealed = seal(&model, salt).unwrap();
    let Proved { answers, proof } = prover.prove(&model, salt, &rows, random()).unwrap();

    assert_eq!(answers, rows.iter().map(|row| model.answer(row)).collect::<Vec<_>>());
    assert!(checker.check(&sealed, &rows, &answers, &proof));

    // One answer turned around.
    for row in [0, 1, ROWS - 1] {
        let mut lied = answers.clone();
        lied[row] = !lied[row];
        assert!(!checker.check(&sealed, &rows, &lied, &proof));
    }
    // The proof is about other people.
    let mut others = rows.clone();
    others[7][3] = (others[7][3] + 1) % 257;
    assert!(!checker.check(&sealed, &others, &answers, &proof));
    // A kinder model, or the same model sealed again.
    let kinder = Model { constant: model.constant + 1, ..model.clone() };
    assert!(!checker.check(&seal(&kinder, salt).unwrap(), &rows, &answers, &proof));
    assert!(!checker.check(&seal(&model, some_salt()).unwrap(), &rows, &answers, &proof));
    // A damaged, cut or longer proof.
    let mut damaged = proof.clone();
    damaged[proof.len() / 2] ^= 1;
    assert!(!checker.check(&sealed, &rows, &answers, &damaged));
    assert!(!checker.check(&sealed, &rows, &answers, &proof[..proof.len() - 1]));
    assert!(!checker.check(&sealed, &rows, &answers, &[proof.as_slice(), &[0]].concat()));
}

/// Runs the circuit's own rules on made-up secrets, without making a proof.
fn rules_hold(model: &Model, rows: &[Row], answers: &[bool]) -> bool {
    use halo2_proofs::{circuit::Value, dev::MockProver};
    let (table, salt) = (model.table().unwrap(), some_salt());
    let public = circuit::public_inputs(circuit::fingerprint(&table, salt.0), rows, answers);
    let secret = Forty { table: Value::known(table), salt: Value::known(salt.0), rows: Value::known(rows.to_vec()) };
    MockProver::run(K, &secret, vec![public]).unwrap().verify().is_ok()
}

#[test]
fn zero_is_a_yes_and_one_below_is_a_no() {
    let zero = [0; HIDDEN];
    let mut model = Model { facts: vec![zero; FACTS], bias: zero, output: zero, constant: 0 };
    model.bias[0] = 1;
    model.output[0] = -1;
    // The first unit's sum is 256, so the score is -256 plus the first fact times the second unit.
    model.facts[0][1] = 1;
    model.output[1] = 1;
    let mut rows = vec![[0; FACTS]; ROWS];
    rows[0][0] = 256;
    rows[1][0] = 255;
    assert_eq!((model.score(&rows[0]), model.score(&rows[1])), (0, -1));
    let answers: Vec<bool> = rows.iter().map(|row| model.answer(row)).collect();
    assert_eq!((answers[0], answers[1]), (true, false));
    assert!(rules_hold(&model, &rows, &answers));
    for row in [0, 1] {
        let mut lied = answers.clone();
        lied[row] = !lied[row];
        assert!(!rules_hold(&model, &rows, &lied));
    }
}

#[test]
fn the_largest_weights_still_fit() {
    let most = 4095;
    for (facts, output) in [(most, most), (most, -most), (-most, most)] {
        let model = Model {
            facts: vec![[facts; HIDDEN]; FACTS],
            bias: [facts; HIDDEN],
            output: [output; HIDDEN],
            constant: output,
        };
        let rows = vec![[256; FACTS]; ROWS];
        let answers: Vec<bool> = rows.iter().map(|row| model.answer(row)).collect();
        assert!(rules_hold(&model, &rows, &answers));
    }
}

#[test]
fn bad_input_is_refused() {
    let model = some_model();
    let too_large = Model { constant: 4096, ..model.clone() };
    assert_eq!(seal(&too_large, some_salt()), Err(ModelError::WeightTooLarge));
    let too_short = Model { facts: model.facts[1..].to_vec(), ..model.clone() };
    assert_eq!(seal(&too_short, some_salt()), Err(ModelError::WrongShape));

    let prover = Prover::new();
    let mut rows = some_rows();
    rows[3][3] = 257;
    assert!(matches!(prover.prove(&model, some_salt(), &rows, random()), Err(ProveError::Rows)));
    assert!(matches!(prover.prove(&model, some_salt(), &rows[1..], random()), Err(ProveError::Rows)));
}
