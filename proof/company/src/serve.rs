//! The one address of a company's server: GET says what anyone may know about it, POST asks it
//! a question.
//!
//! Deciding and proving share the address on purpose: by the time someone has read their letter
//! and asks about it, the prover is ready. On this computer the same program runs as a plain
//! server, and `VERCEL_DEV_PORT` sets its port.

use std::sync::OnceLock;

use http_body_util::{BodyExt, Limited};
use serde_json::json;
use vercel_runtime::{Error, Request, Response, ResponseBody, run, service_fn};

use crate::desk::{Desk, Refusal};

/// A question is about 30 KB.
const LARGEST_QUESTION: usize = 100_000;

/// One company: its public file, and the environment variable that holds its secret.
#[derive(Clone, Copy)]
struct Server {
    file: &'static str,
    variable: &'static str,
}

/// Runs a company's server until the computer stops it.
pub fn serve(file: &'static str, variable: &'static str) -> Result<(), Error> {
    let server = Server { file, variable };
    tokio::runtime::Runtime::new()?.block_on(async {
        // Get ready before the first question instead of during it.
        tokio::task::spawn_blocking(move || {
            if let Err(problem) = server.desk() {
                eprintln!("{problem}");
            }
        });
        run(service_fn(move |request| server.handle(request))).await
    })
}

impl Server {
    fn desk(self) -> &'static Result<Desk, String> {
        static DESK: OnceLock<Result<Desk, String>> = OnceLock::new();
        DESK.get_or_init(|| {
            let secret = std::env::var(self.variable).map_err(|_| format!("{} is not set", self.variable))?;
            Desk::new(self.file, &secret)
        })
    }

    async fn handle(self, request: Request) -> Result<Response<ResponseBody>, Error> {
        let answer = match request.method().as_str() {
            // Any site may ask: the letter's signature decides, not the page that sends it.
            "OPTIONS" => return reply(204, None),
            "GET" => self.with_desk(|desk| Ok(serde_json::to_value(desk.public()))).await?,
            "POST" => match Limited::new(request.into_body(), LARGEST_QUESTION).collect().await {
                Ok(body) => {
                    let question = body.to_bytes();
                    self.with_desk(move |desk| desk.answer(&question).map(serde_json::to_value)).await?
                }
                Err(_) => Err(Refusal::Unclear("The question is too long.")),
            },
            _ => return reply(405, None),
        };
        match answer {
            Ok(answer) => reply(200, Some(answer?)),
            Err(refusal) => {
                let company = self.desk().as_ref().map_or("The company", Desk::name);
                reply(refusal.status(), Some(json!({ "error": refusal.code(), "message": refusal.message(company) })))
            }
        }
    }

    /// Runs `work` away from the thread that answers requests, since a proof keeps it busy.
    async fn with_desk<T: Send + 'static>(
        self,
        work: impl FnOnce(&Desk) -> Result<T, Refusal> + Send + 'static,
    ) -> Result<Result<T, Refusal>, Error> {
        let run = move || self.desk().as_ref().map_err(|_| Refusal::Broken).and_then(work);
        Ok(tokio::task::spawn_blocking(run).await?)
    }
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
