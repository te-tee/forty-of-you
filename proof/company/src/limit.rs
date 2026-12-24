//! How often one letter may ask. Every answer says a little about the AI, so someone who may ask
//! without end can learn to copy it.
//!
//! The count is kept in this server's memory. Where several servers run side by side, or one is
//! stopped and started, each count begins again. A company that needs one count for all of them
//! keeps it in its own database instead, behind the same two functions.

use std::collections::HashMap;
use std::sync::{Mutex, PoisonError};
use std::time::{Duration, Instant};

const A_DAY: Duration = Duration::from_secs(24 * 60 * 60);
/// Past this many letters, the ones that may ask again are forgotten.
const MANY: usize = 10_000;

pub struct Limit {
    most: u32,
    letters: Mutex<HashMap<String, Asked>>,
}

struct Asked {
    first: Instant,
    times: u32,
}

impl Limit {
    pub fn new(most: u32) -> Self {
        Self { most, letters: Mutex::default() }
    }

    /// Counts one more question about a letter, unless it has had all of its questions for a day.
    pub fn allows(&self, letter: &str, now: Instant) -> bool {
        // A thread that stopped halfway leaves a count that is still right.
        let mut letters = self.letters.lock().unwrap_or_else(PoisonError::into_inner);
        let is_over = |asked: &Asked| now.duration_since(asked.first) >= A_DAY;
        if letters.len() >= MANY {
            letters.retain(|_, asked| !is_over(asked));
        }
        let asked = letters.entry(letter.into()).or_insert(Asked { first: now, times: 0 });
        if is_over(asked) {
            *asked = Asked { first: now, times: 0 };
        }
        if asked.times >= self.most {
            return false;
        }
        asked.times += 1;
        true
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn each_letter_has_its_own_questions_and_gets_new_ones_after_a_day() {
        let limit = Limit::new(2);
        let start = Instant::now();
        let ask = |letter: &str, hours: u64| limit.allows(letter, start + Duration::from_secs(hours * 3600));
        assert!(ask("one", 0) && ask("one", 1));
        assert!(!ask("one", 2) && !ask("one", 23));
        assert!(ask("two", 23));
        assert!(ask("one", 24) && ask("one", 25));
        assert!(!ask("one", 26));
    }

    #[test]
    fn forgets_letters_that_may_ask_again() {
        let limit = Limit::new(1);
        let start = Instant::now();
        for letter in 0..MANY {
            assert!(limit.allows(&letter.to_string(), start));
        }
        assert!(limit.allows("late", start + A_DAY));
        assert_eq!(limit.letters.lock().unwrap().len(), 1);
    }
}
