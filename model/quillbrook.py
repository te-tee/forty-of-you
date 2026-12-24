"""Trains Quillbrook's two AIs on 1,989 real mortgage decisions.

    pip install -r model/requirements.txt
    python model/quillbrook.py --out <private folder>

The first AI reads the whole form, as if nobody had thought about it. The second reads only
the loan and the money. Both copy what real lenders in Boston decided in 1990.

The weights are the lender's secret, so they go to a private folder and never into the
repository. What may be public, such as how often each AI agrees with the real decisions, goes
to quillbrook.report.json. The training starts from a random seed that is not kept, so nobody
can make the same weights again from the public data.
"""

import numpy as np
import pandas as pd
import wooldridge

from network import encode_all, features_of, in_whole_numbers, run, score, train, unseen_ranking

FEATURES = features_of("quillbrook")
NAMES = [feature["id"] for feature in FEATURES]
# A dollar in 1990 bought about what 2.5 dollars buy now.
MONEY_SINCE_1990 = 2.5

# What asking for less, owing less or paying on time can never do is turn a yes into a no.
# 1: more of it can only help. -1: more of it can only hurt.
DIRECTION = {
    "loan_share": -1,
    "housing_share": -1,
    "debt_share": -1,
    "cosigner": 1,
    "income": 1,
    "savings": 1,
    "slow_payments": -1,
    "late_mortgage": -1,
    "bankruptcy": -1,
    "unverified": -1,
}

# Who someone is, and what can stand in for it. The second AI never sees these.
ABOUT_THE_PERSON = [
    *["woman", "black", "hispanic", "married", "dependants", "older", "college"],
    *["area_income", "area_empty", "area_boarded", "self_employed", "jobless_rate"],
]


def load():
    """The real applications, as the values the recipe reads, and the real decisions."""
    data = wooldridge.data("loanapp")
    # Two records hold 999999 where the number of months or credit lines is missing.
    data = data[(data.term <= 480) & (data.lines < 999_999)].reset_index(drop=True)
    values = pd.DataFrame(
        {
            "loan_share": data.loanprc * 10_000,
            "housing_share": data.hrat * 100,
            "debt_share": data.obrat * 100,
            "months": data.term / 12,
            "fixed_rate": data.fixadj,
            "insured": data.inss,
            "cosigner": data.cosign,
            "gift": data.gift,
            "income": (data.atotinc + data.cototinc) * MONEY_SINCE_1990,
            "savings": data.liq * 1000 * MONEY_SINCE_1990,
            "slow_payments": data.cons,
            "late_mortgage": data.mortlat1 + 2 * data.mortlat2,
            "no_mortgage_before": data.mortno,
            "bankruptcy": data.pubrec,
            "unverified": data.unver,
            "several_homes": data.multi.fillna(0),
            "woman": 1 - data.male.fillna(1),
            "black": data.black,
            "hispanic": data.hispan,
            "married": data.married.fillna(0),
            "dependants": data.dep.fillna(0),
            "older": data.old,
            "college": data.sch,
            "area_income": data.mi,
            "area_empty": data.vr,
            "area_boarded": data.bd,
            "self_employed": data.self,
            "jobless_rate": data.unem * 10,
        }
    )
    return encode_all(values, FEATURES), data.approve.to_numpy(), data


def describe(model, rows, answers, data, unseen):
    """The public facts about one AI. Counts only, so they say little about its weights."""
    said_no = score(model, rows) < 0
    groups = {"white": data.white == 1, "Black": data.black == 1, "Hispanic": data.hispan == 1}
    changed = rows[said_no & (data.black == 1)].copy()
    changed[:, NAMES.index("black")] = 0
    return {
        "agrees_with_the_real_decision": round(float(np.mean(~said_no == answers)), 3),
        "ranking_on_unseen_applications": round(unseen, 3),
        "said_no": int(said_no.sum()),
        "said_no_share": {name: round(float(said_no[group].mean()), 3) for name, group in groups.items()},
        "black_applicants_refused": len(changed),
        "of_those_a_yes_with_only_origin_changed_to_white": int((score(model, changed) >= 0).sum()),
    }


def build(seed):
    rows, answers, data = load()
    groups = {"white": data.white == 1, "Black": data.black == 1, "Hispanic": data.hispan == 1}
    real = {name: round(float(1 - data.approve[group].mean()), 3) for name, group in groups.items()}
    report = {"applications": len(rows), "real_decisions": {"said_no": int((answers == 0).sum()), "said_no_share": real}}
    direction = np.array([DIRECTION.get(name, 0) for name in NAMES])
    ais = {}
    for name, reads in {"whole-form": np.ones(len(NAMES), bool), "money-only": ~np.isin(NAMES, ABOUT_THE_PERSON)}.items():
        model = in_whole_numbers(train(rows, answers, reads, direction, seed), rows, answers.mean())
        ais[name] = model
        report[name] = describe(model, rows, answers, data, unseen_ranking(rows, answers, reads, direction, seed))
    return ais, report


if __name__ == "__main__":
    run("quillbrook", build, __doc__)
