"""Trains Quillbrook's two AIs on 1,989 real mortgage decisions.

    pip install -r model/requirements.txt
    python model/train.py --out <private folder>

The first AI reads the whole form, as if nobody had thought about it. The second reads only
the loan and the money facts. Both copy what real lenders in Boston decided in 1990.

The weights are the lender's secret, so they go to a private folder and never into the
repository. What may be public, such as how often each AI agrees with the real decisions, goes
to model/report.json. The training starts from a random seed that is not kept, so nobody can
make the same weights again from the public data.
"""

import argparse
import json
import secrets
from pathlib import Path

import numpy as np
import pandas as pd
import wooldridge

HERE = Path(__file__).parent
RECIPE = json.loads((HERE.parent / "packages/protocol/src/recipe.json").read_text())
FEATURES = [feature["id"] for feature in RECIPE["features"]]
GROUPS = [feature["group"] for feature in RECIPE["features"]]

ONE = 256
HIDDEN = 8
WEIGHT_LIMIT = 4095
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
            "months": data.term,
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
    assert list(values) == FEATURES
    rows = np.column_stack([encode(values[feature["id"]], feature["curve"]) for feature in RECIPE["features"]])
    return rows, data.approve.to_numpy(), data


def encode(values, curve):
    """The same straight lines as packages/protocol/src/recipe.ts."""
    points = np.array(curve, float)
    return np.floor(np.interp(values, points[:, 0], points[:, 1]) + 0.5).astype(int)


def train(rows, answers, reads, seed, steps=2500, rate=0.02, decay=4e-3):
    """Fits the network with Adam, keeping every weight on the side DIRECTION allows."""
    random = np.random.default_rng(seed)
    x = rows / ONE
    side = np.where(np.arange(HIDDEN) < HIDDEN // 2, 1, -1)
    direction = np.array([DIRECTION.get(name, 0) for name in FEATURES])
    facts = random.normal(0, 0.5, (len(FEATURES), HIDDEN))
    bias = random.normal(0, 0.3, HIDDEN)
    output = np.abs(random.normal(0.7, 0.2, HIDDEN)) * side
    constant = np.array([2.0])

    def keep_the_rules():
        facts[~reads] = 0
        facts[(direction[:, None] * side * facts) < 0] = 0
        output[output * side < 0] = 0

    keep_the_rules()
    parts = [facts, bias, output, constant]
    mean = [np.zeros_like(part) for part in parts]
    spread = [np.zeros_like(part) for part in parts]
    for step in range(1, steps + 1):
        total = x @ facts + bias
        active = np.maximum(total, 0)
        error = (1 / (1 + np.exp(-(active @ output + constant[0]))) - answers) / len(answers)
        back = np.outer(error, output) * (total > 0)
        slopes = [x.T @ back + decay * facts, back.sum(0), active.T @ error + decay * output, np.array([error.sum()])]
        for part, slope, m, s in zip(parts, slopes, mean, spread):
            m[:] = 0.9 * m + 0.1 * slope
            s[:] = 0.999 * s + 0.001 * slope**2
            part -= rate * (m / (1 - 0.9**step)) / (np.sqrt(s / (1 - 0.999**step)) + 1e-8)
        keep_the_rules()
    return facts, bias, output, constant[0]


def in_whole_numbers(network, rows, answers):
    """Rounds the network, and moves its line so it says no as often as the real lenders did."""
    facts, bias, output, constant = network
    round_all = lambda values: np.clip(np.round(np.asarray(values) * ONE), -WEIGHT_LIMIT, WEIGHT_LIMIT).astype(int)
    model = {
        "facts": round_all(facts).tolist(),
        "bias": round_all(bias).tolist(),
        "output": round_all(output).tolist(),
        "constant": int(round_all(constant)),
    }
    line = np.quantile(score(model, rows), 1 - answers.mean())
    model["constant"] = int(np.clip(model["constant"] - round(line / ONE**2), -WEIGHT_LIMIT, WEIGHT_LIMIT))
    return model


def score(model, rows):
    """The model's score, exactly as the circuit works it out. Zero or more is a yes."""
    totals = rows @ np.array(model["facts"]) + np.array(model["bias"]) * ONE
    return np.maximum(totals, 0) @ np.array(model["output"]) + model["constant"] * ONE**2


def ranking(scores, answers):
    """How often a real yes scores above a real no: 0.5 is a coin toss, 1 is perfect."""
    order = pd.Series(scores).rank().to_numpy()
    yes = answers == 1
    return (order[yes].sum() - yes.sum() * (yes.sum() + 1) / 2) / (yes.sum() * (~yes).sum())


def unseen_ranking(rows, answers, reads, seed, folds=5):
    """The ranking on applications the network never saw, averaged over the folds."""
    fold = np.random.default_rng(seed).permutation(len(rows)) % folds
    results = []
    for held in range(folds):
        kept = fold != held
        model = in_whole_numbers(train(rows[kept], answers[kept], reads, seed + held), rows[kept], answers[kept])
        results.append(ranking(score(model, rows[~kept]), answers[~kept]))
    return float(np.mean(results))


def describe(model, rows, answers, data, unseen):
    """The public facts about one AI. Counts only, so they say little about its weights."""
    said_no = score(model, rows) < 0
    groups = {"white": data.white == 1, "Black": data.black == 1, "Hispanic": data.hispan == 1}
    changed = rows[said_no & (data.black == 1)].copy()
    changed[:, FEATURES.index("black")] = 0
    return {
        "agrees_with_the_real_decision": round(float(np.mean(~said_no == answers)), 3),
        "ranking_on_unseen_applications": round(unseen, 3),
        "said_no": int(said_no.sum()),
        "said_no_share": {name: round(float(said_no[group].mean()), 3) for name, group in groups.items()},
        "black_applicants_refused": len(changed),
        "of_those_a_yes_with_only_origin_changed_to_white": int((score(model, changed) >= 0).sum()),
    }


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--out", type=Path, required=True, help="a private folder for the weights")
    parser.add_argument("--seed", type=int, help="for tests only: a fixed seed makes the weights guessable")
    arguments = parser.parse_args()
    seed = arguments.seed if arguments.seed is not None else secrets.randbits(96)

    rows, answers, data = load()
    real = {name: round(float(1 - data.approve[group].mean()), 3) for name, group in
            {"white": data.white == 1, "Black": data.black == 1, "Hispanic": data.hispan == 1}.items()}
    report = {"applications": len(rows), "real_decisions": {"said_no": int((answers == 0).sum()), "said_no_share": real}}
    arguments.out.mkdir(parents=True, exist_ok=True)
    about_the_person = np.isin(GROUPS, ["who", "stand-in"])
    for name, reads in {"whole-form": np.ones(len(FEATURES), bool), "money-only": ~about_the_person}.items():
        model = in_whole_numbers(train(rows, answers, reads, seed), rows, answers)
        (arguments.out / f"{name}.json").write_text(json.dumps(model))
        report[name] = describe(model, rows, answers, data, unseen_ranking(rows, answers, reads, seed))
    if arguments.seed is None:
        (HERE / "report.json").write_text(json.dumps(report, indent=2) + "\n")
    print(json.dumps(report, indent=2))


if __name__ == "__main__":
    main()
