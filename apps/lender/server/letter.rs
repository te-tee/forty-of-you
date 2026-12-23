//! Decision letters: what one says, and the signature that makes it the lender's word.

use base64::{Engine, prelude::BASE64_URL_SAFE_NO_PAD as BASE64};
use p256::ecdsa::{
    Signature, SigningKey, VerifyingKey,
    signature::{Signer, Verifier},
};
use serde::{Deserialize, Serialize};

use crate::recipe::Form;

/// What a letter says. `packages/protocol/src/letter.ts` reads it in the browser.
#[derive(Debug, Deserialize, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Letter {
    pub version: u8,
    pub id: String,
    pub company: String,
    pub person: String,
    pub decided_at: String,
    /// The AI that decided, by name and by its sealed fingerprint.
    pub ai: String,
    pub fingerprint: String,
    pub form: Form,
    /// The form as the AI read it.
    pub row: Vec<u16>,
    pub answer: Answer,
}

#[derive(Clone, Copy, Debug, Deserialize, PartialEq, Serialize)]
#[serde(rename_all = "lowercase")]
pub enum Answer {
    Yes,
    No,
}

/// A letter as it travels: the exact text that was signed, and the signature over it. The text
/// is never written out again on the way, so there is nothing to disagree about.
#[derive(Clone, Debug, Deserialize, Serialize)]
pub struct SignedLetter {
    pub payload: String,
    pub signature: String,
}

/// Signs letters, and knows its own again.
pub struct Pen {
    key: SigningKey,
}

impl Pen {
    pub fn new(key: &str) -> Result<Self, String> {
        let key = BASE64.decode(key).map_err(|_| "the signing key is not base64")?;
        Ok(Self { key: SigningKey::from_slice(&key).map_err(|_| "the signing key is not a P-256 key")? })
    }

    /// The public half of the key, as browsers import it.
    pub fn public_key(&self) -> String {
        BASE64.encode(VerifyingKey::from(&self.key).to_encoded_point(false).as_bytes())
    }

    pub fn sign(&self, letter: &Letter) -> SignedLetter {
        let payload = serde_json::to_string(letter).expect("a letter is plain data");
        let signature: Signature = self.key.sign(payload.as_bytes());
        SignedLetter { payload, signature: BASE64.encode(signature.to_bytes()) }
    }

    /// The letter, if this pen signed it.
    pub fn read(&self, letter: &SignedLetter) -> Option<Letter> {
        let signature = Signature::from_slice(&BASE64.decode(&letter.signature).ok()?).ok()?;
        VerifyingKey::from(&self.key).verify(letter.payload.as_bytes(), &signature).ok()?;
        serde_json::from_str(&letter.payload).ok()
    }
}
