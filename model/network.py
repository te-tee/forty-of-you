"""The small network every company here uses, and how it is trained.

It has one hidden layer of eight units. After training, every number in it is a whole number,
and it scores exactly as proof/circuit/src/model.rs does.
"""

import argparse
import json
import secrets
from pathlib import Path

import numpy as np
import pandas as pd

HERE = Path(__file__).parent
ONE = 256
HIDDEN = 8
WEIGHT_LIMIT = 4095


def features_of(company):
    """The facts a company's AI reads, from its public file."""
    return json.loads((HERE.parent / f"packages/protocol/src/companies/{company}.json").read_text())["features"]


def encode_all(values, features):
    """Real applications, as the values each feature reads, turned into the numbers of the public file."""
    assert list(values) == [feature["id"] for feature in features]
    return np.column_stack([encode(values[feature["id"]], feature["curve"]) for feature in features])


def encode(values, curve):
    """The same straight lines as packages/protocol/src/recipe.ts."""
    points = np.array(curve, float)
    return np.floor(np.interp(values, points[:, 0], points[:, 1]) + 0.5).astype(int)


def train(rows, answers, reads, direction, seed, steps=2500, rate=0.02, decay=4e-3):
    """Fits the network with Adam.

    `reads` says which facts it may use. `direction` keeps every weight on the side where more of a
    fact can only help (1) or only hurt (-1). 0 leaves the fact free.
    """
    random = np.random.default_rng(seed)
    x = rows / ONE
    side = np.where(np.arange(HIDDEN) < HIDDEN // 2, 1, -1)
    facts = random.normal(0, 0.5, (rows.shape[1], HIDDEN))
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


def in_whole_numbers(network, rows, yes_share):
    """Rounds the network, and moves its line so that it says yes to this share of the rows."""
    facts, bias, output, constant = network
    round_all = lambda values: np.clip(np.round(np.asarray(values) * ONE), -WEIGHT_LIMIT, WEIGHT_LIMIT).astype(int)
    model = {
        "facts": round_all(facts).tolist(),
        "bias": round_all(bias).tolist(),
        "output": round_all(output).tolist(),
        "constant": int(round_all(constant)),
    }
    line = np.quantile(score(model, rows), 1 - yes_share)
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


def unseen_ranking(rows, answers, reads, direction, seed, groups=None, folds=5):
    """The ranking on applications the network never saw, averaged over the folds.

    Rows in the same group, such as four applications for one job, stay in the same fold.
    """
    groups = np.arange(len(rows)) if groups is None else groups
    fold = np.random.default_rng(seed).permutation(groups.max() + 1)[groups] % folds
    results = []
    for held in range(folds):
        kept = fold != held
        model = in_whole_numbers(train(rows[kept], answers[kept], reads, direction, seed + held), rows[kept], 0.5)
        results.append(ranking(score(model, rows[~kept]), answers[~kept]))
    return float(np.mean(results))


def run(company, build, about):
    """The command line of each company's file: `build(seed)` returns the AIs and the public report."""
    parser = argparse.ArgumentParser(description=about, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--out", type=Path, required=True, help="a private folder for the weights")
    parser.add_argument("--seed", type=int, help="for tests only: a fixed seed makes the weights guessable")
    arguments = parser.parse_args()
    ais, report = build(arguments.seed if arguments.seed is not None else secrets.randbits(96))
    arguments.out.mkdir(parents=True, exist_ok=True)
    for name, model in ais.items():
        (arguments.out / f"{name}.json").write_text(json.dumps(model))
    if arguments.seed is None:
        (HERE / f"{company}.report.json").write_text(json.dumps(report, indent=2) + "\n")
    print(json.dumps(report, indent=2))
