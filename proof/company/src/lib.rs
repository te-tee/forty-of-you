//! The server a company runs to join. It decides on an application and signs the letter. When
//! someone brings the letter back, it says what the same AI would have answered for eighty
//! versions of it, and proves it. It never returns a score or a weight.
//!
//! A company brings three things: its public file (`packages/protocol/src/companies/`), its
//! secret in an environment variable, and one line that calls [`serve`].

mod desk;
mod form;
mod letter;
mod limit;
mod serve;

pub use desk::{Desk, Refusal};
pub use form::Form;
pub use letter::SignedLetter;
pub use serve::serve;
pub use vercel_runtime::Error;

#[cfg(test)]
mod tests;
