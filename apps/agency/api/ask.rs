//! /api/ask: the server of Wrenfield Staffing. Everything it does is in proof/company.

fn main() -> Result<(), forty_company::Error> {
    forty_company::serve(include_str!("../../../packages/protocol/src/companies/wrenfield.json"), "WRENFIELD_SECRET")
}
