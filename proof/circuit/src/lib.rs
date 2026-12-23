//! Forty of You: proves what a sealed scoring model answers, without showing the model.
//!
//! The proof system is Halo 2 over the Pasta curves, as Zcash uses it. It needs no trusted
//! setup: the public parameters come from hashing, so nobody holds a secret that could forge a
//! proof.

mod circuit;
pub mod model;

use ff::{FromUniformBytes, PrimeField};
use halo2_proofs::{
    plonk::{self, ProvingKey, SingleVerifier, VerifyingKey, create_proof, keygen_pk, keygen_vk, verify_proof},
    poly::commitment::Params,
    transcript::{Blake2bRead, Blake2bWrite, Challenge255},
};
use pasta_curves::{EqAffine, Fp};
use rand_core::CryptoRng;

pub use circuit::ROWS;
pub use model::{FACTS, Model, ModelError, Row};

use circuit::{Forty, K};

/// The sealed fingerprint of a model, as 32 bytes.
pub type Fingerprint = [u8; 32];

/// The secret that keeps anyone from guessing a model from its fingerprint.
#[derive(Clone, Copy)]
pub struct Salt(Fp);

impl Salt {
    /// Makes a salt from 64 random bytes.
    pub fn from_random(bytes: &[u8; 64]) -> Self {
        Self(Fp::from_uniform_bytes(bytes))
    }
}

#[derive(Debug)]
pub enum ProveError {
    Model(ModelError),
    /// There must be exactly [`ROWS`] rows, with every fact from 0 to 256.
    Rows,
    Proof(plonk::Error),
}

impl std::fmt::Display for ProveError {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        match self {
            ProveError::Model(error) => write!(f, "{error}"),
            ProveError::Rows => write!(f, "a proof covers {ROWS} rows, with every fact from 0 to 256"),
            ProveError::Proof(error) => write!(f, "no proof could be made: {error}"),
        }
    }
}

impl std::error::Error for ProveError {}

/// The answers for every row, and the proof that the sealed model gave them.
#[derive(Clone, Debug)]
pub struct Proved {
    pub answers: Vec<bool>,
    pub proof: Vec<u8>,
}

/// The fingerprint a company lodges with the witnesses.
pub fn seal(model: &Model, salt: Salt) -> Result<Fingerprint, ModelError> {
    Ok(circuit::fingerprint(&model.table()?, salt.0).to_repr())
}

fn valid_rows(rows: &[Row]) -> bool {
    rows.len() == ROWS && rows.iter().flatten().all(|fact| i64::from(*fact) <= model::ONE)
}

/// Makes proofs. Building one takes a moment, so keep it.
pub struct Prover {
    params: Params<EqAffine>,
    key: ProvingKey<EqAffine>,
}

impl Default for Prover {
    fn default() -> Self {
        Self::new()
    }
}

impl Prover {
    pub fn new() -> Self {
        let params = Params::new(K);
        let shape = Forty::empty();
        let key = keygen_vk(&params, &shape).expect("the circuit fits its grid");
        let key = keygen_pk(&params, key, &shape).expect("the circuit fits its grid");
        Self { params, key }
    }

    /// Answers every row and proves it.
    pub fn prove(&self, model: &Model, salt: Salt, rows: &[Row], rng: impl CryptoRng) -> Result<Proved, ProveError> {
        use halo2_proofs::circuit::Value;
        if !valid_rows(rows) {
            return Err(ProveError::Rows);
        }
        let table = model.table().map_err(ProveError::Model)?;
        let answers: Vec<bool> = rows.iter().map(|row| model.answer(row)).collect();
        let public = circuit::public_inputs(circuit::fingerprint(&table, salt.0), rows, &answers);
        let secret =
            Forty { table: Value::known(table), salt: Value::known(salt.0), rows: Value::known(rows.to_vec()) };

        let mut transcript = Blake2bWrite::<_, EqAffine, Challenge255<_>>::init(Vec::new());
        create_proof(&self.params, &self.key, &[secret], &[&[&public]], rng, &mut transcript)
            .map_err(ProveError::Proof)?;
        Ok(Proved { answers, proof: transcript.finalize() })
    }
}

/// Checks proofs. It is built from the circuit alone, so there is no key to download or trust.
pub struct Checker {
    params: Params<EqAffine>,
    key: VerifyingKey<EqAffine>,
}

impl Default for Checker {
    fn default() -> Self {
        Self::new()
    }
}

impl Checker {
    pub fn new() -> Self {
        let params = Params::new(K);
        let key = keygen_vk(&params, &Forty::empty()).expect("the circuit fits its grid");
        Self { params, key }
    }

    /// True only when the model behind `fingerprint` gives exactly `answers` for `rows`.
    pub fn check(&self, fingerprint: &Fingerprint, rows: &[Row], answers: &[bool], proof: &[u8]) -> bool {
        let Some(fingerprint) = circuit::from_bytes(fingerprint) else { return false };
        if !valid_rows(rows) || answers.len() != ROWS {
            return false;
        }
        let public = circuit::public_inputs(fingerprint, rows, answers);
        let mut unread = proof;
        let mut transcript = Blake2bRead::<_, EqAffine, Challenge255<_>>::init(&mut unread);
        let strategy = SingleVerifier::new(&self.params);
        let accepted = verify_proof(&self.params, &self.key, strategy, &[&[&public]], &mut transcript).is_ok();
        drop(transcript);
        // Nothing may follow the proof.
        accepted && unread.is_empty()
    }
}

#[cfg(test)]
mod tests;
