//! /api/ask: the server of Quillbrook Home Loans. Everything it does is in proof/company.

fn main() -> Result<(), forty_company::Error> {
    forty_company::serve(include_str!("../../../packages/protocol/src/companies/quillbrook.json"), "QUILLBROOK_SECRET")
}
