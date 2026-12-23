//! The checker as WebAssembly, with a plain C interface, so that no generated glue code sits
//! between the page and the check. `packages/checker` calls it.
//!
//! The page asks for memory, writes one message into it and reads one number back:
//! the fingerprint (32 bytes), then for each row its answer (1 byte) and its facts (2 bytes
//! each, lowest byte first), then the proof.

use std::{
    alloc::{GlobalAlloc, Layout, System},
    sync::OnceLock,
};

use forty_circuit::{Checker, FACTS, ROWS, Row};

/// Clears memory when it is given back. The published file is this module with its memory
/// already prepared (see `scripts/build-checker.mjs`), and leftovers would make it five times
/// larger.
struct Clearing;

unsafe impl GlobalAlloc for Clearing {
    unsafe fn alloc(&self, layout: Layout) -> *mut u8 {
        unsafe { System.alloc(layout) }
    }

    unsafe fn dealloc(&self, pointer: *mut u8, layout: Layout) {
        unsafe {
            pointer.write_bytes(0, layout.size());
            System.dealloc(pointer, layout);
        }
    }
}

#[global_allocator]
static MEMORY: Clearing = Clearing;

const ROW_BYTES: usize = 1 + 2 * FACTS;
const HEAD: usize = 32 + ROWS * ROW_BYTES;

fn checker() -> &'static Checker {
    static CHECKER: OnceLock<Checker> = OnceLock::new();
    CHECKER.get_or_init(Checker::new)
}

/// Works out the checking key from the circuit. It takes a moment, so the page calls this
/// early, in a worker.
#[unsafe(no_mangle)]
pub extern "C" fn prepare() {
    checker();
}

/// Memory for one message.
#[unsafe(no_mangle)]
pub extern "C" fn reserve(length: usize) -> *mut u8 {
    Box::into_raw(vec![0u8; length].into_boxed_slice()).cast()
}

/// 1 when the proof holds for exactly this message, and 0 in every other case.
///
/// # Safety
/// `message` must come from [`reserve`] with the same `length`, and is given back here.
#[unsafe(no_mangle)]
pub unsafe extern "C" fn check(message: *mut u8, length: usize) -> u32 {
    let message = unsafe { Box::from_raw(std::ptr::slice_from_raw_parts_mut(message, length)) };
    u32::from(holds(&message))
}

fn holds(message: &[u8]) -> bool {
    let Some((head, proof)) = message.split_at_checked(HEAD) else { return false };
    let (fingerprint, table) = head.split_at(32);
    let mut answers = Vec::with_capacity(ROWS);
    let mut rows: Vec<Row> = Vec::with_capacity(ROWS);
    for row in table.chunks_exact(ROW_BYTES) {
        match row[0] {
            0 => answers.push(false),
            1 => answers.push(true),
            _ => return false,
        }
        rows.push(std::array::from_fn(|fact| u16::from_le_bytes([row[1 + 2 * fact], row[2 + 2 * fact]])));
    }
    let fingerprint = fingerprint.try_into().expect("32 bytes");
    checker().check(&fingerprint, &rows, &answers, proof)
}
