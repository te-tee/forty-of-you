//! How long one proof takes on this computer:
//! `cargo run --release --example timings`, with `RAYON_NUM_THREADS=1` for one thread.
use std::time::Instant;

use forty_circuit::{Checker, FACTS, Model, Prover, ROWS, Row, Salt, seal};
use getrandom::SysRng;
use rand_core::{Rng, UnwrapErr};

fn main() {
    let mut random = UnwrapErr(SysRng);
    let mut weights = || std::array::from_fn(|_| (random.next_u32() % 1200) as i32 - 600);
    let model =
        Model { facts: (0..FACTS).map(|_| weights()).collect(), bias: weights(), output: weights(), constant: 7 };
    let rows: Vec<Row> = (0..ROWS).map(|_| std::array::from_fn(|_| (random.next_u32() % 257) as u16)).collect();
    let salt = Salt::from_random(&[7; 64]);

    let start = Instant::now();
    let prover = Prover::new();
    println!("get the prover ready   {:>5} ms", start.elapsed().as_millis());
    let start = Instant::now();
    let checker = Checker::new();
    println!("get the checker ready  {:>5} ms", start.elapsed().as_millis());
    let sealed = seal(&model, salt).unwrap();
    for _ in 0..3 {
        let start = Instant::now();
        let proved = prover.prove(&model, salt, &rows, &mut random).unwrap();
        let prove = start.elapsed().as_millis();
        let start = Instant::now();
        assert!(checker.check(&sealed, &rows, &proved.answers, &proved.proof));
        let check = start.elapsed().as_millis();
        println!("prove {prove:>5} ms   check {check:>3} ms   proof {} bytes", proved.proof.len());
    }
}
