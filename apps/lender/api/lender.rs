//! /api/lender: GET says what anyone may know about the lender, POST asks it a question.
//!
//! Deciding and proving share one address on purpose: by the time someone has read their letter
//! and asks about it, the prover is ready. On this computer the same program runs as a plain
//! server, and `VERCEL_DEV_PORT` sets its port.

use std::sync::LazyLock;

use http_body_util::{BodyExt, Limited};
use quillbrook::{Lender, Refusal};
use serde_json::json;
use vercel_runtime::{Error, Request, Response, ResponseBody, run, service_fn};

/// A question is about 30 KB.
const LARGEST_QUESTION: usize = 100_000;

static LENDER: LazyLock<Result<Lender, String>> = LazyLock::new(|| {
    let secret = std::env::var("QUILLBROOK_SECRET").map_err(|_| "QUILLBROOK_SECRET is not set".to_string())?;
    Lender::new(&secret)
});

#[tokio::main]
async fn main() -> Result<(), Error> {
    // Get ready before the first question instead of during it.
    tokio::task::spawn_blocking(|| {
        if let Err(problem) = LENDER.as_ref() {
            eprintln!("{problem}");
        }
    });
    run(service_fn(handle)).await
}

async fn handle(request: Request) -> Result<Response<ResponseBody>, Error> {
    let answer = match request.method().as_str() {
        // Any site may ask: the letter's signature decides, not the page that sends it.
        "OPTIONS" => return reply(204, None),
        "GET" => with_lender(|lender| Ok(serde_json::to_value(lender.public()))).await?,
        "POST" => match Limited::new(request.into_body(), LARGEST_QUESTION).collect().await {
            Ok(body) => {
                let question = body.to_bytes();
                with_lender(move |lender| lender.answer(&question).map(serde_json::to_value)).await?
            }
            Err(_) => Err(Refusal::Unclear("The question is too long.")),
        },
        _ => return reply(405, None),
    };
    match answer {
        Ok(answer) => reply(200, Some(answer?)),
        Err(refusal) => {
            reply(refusal.status(), Some(json!({ "error": refusal.code(), "message": refusal.message() })))
        }
    }
}

/// Runs `work` away from the thread that answers requests, since a proof keeps it busy.
async fn with_lender<T: Send + 'static>(
    work: impl FnOnce(&Lender) -> Result<T, Refusal> + Send + 'static,
) -> Result<Result<T, Refusal>, Error> {
    let run = move || LENDER.as_ref().map_err(|_| Refusal::Broken).and_then(work);
    Ok(tokio::task::spawn_blocking(run).await?)
}

fn reply(status: u16, body: Option<serde_json::Value>) -> Result<Response<ResponseBody>, Error> {
    let response = Response::builder()
        .status(status)
        .header("Access-Control-Allow-Origin", "*")
        .header("Access-Control-Allow-Methods", "GET, POST")
        .header("Access-Control-Allow-Headers", "Content-Type")
        .header("Access-Control-Max-Age", "86400")
        .header("Cache-Control", "no-store");
    Ok(match body {
        Some(body) => response.header("Content-Type", "application/json").body(ResponseBody::from(body))?,
        None => response.body(ResponseBody::from(()))?,
    })
}
