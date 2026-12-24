"""Trains Wrenfield's AI on 4,870 real job applications.

    pip install -r model/requirements.txt
    python model/wrenfield.py --out <private folder>

In 2001 and 2002 Marianne Bertrand and Sendhil Mullainathan answered job adverts in Boston and
Chicago with invented applications. They gave each one a first name at random, and counted which
ones the employers called back. The AI learns from those callbacks, so it learned what the names
did too. Nobody at Wrenfield, which is invented, told it to look at them.

Only 8 in 100 were called back. The AI ranks applications, and Wrenfield talks to the best 30 in
100. As with Quillbrook, the weights go to a private folder.
"""

import numpy as np
import pandas as pd
import rdatasets

from network import encode_all, features_of, in_whole_numbers, run, score, train, unseen_ranking

FEATURES = features_of("wrenfield")
NAMES = [feature["id"] for feature in FEATURES]
YES_SHARE = 0.3

# More of these can only help or only hurt, so that nobody is told to leave out an award.
DIRECTION = {
    **{name: 1 for name in ["experience", "college", "honors", "special", "computer", "volunteer", "email"]},
    "gap": -1,
}


def load():
    """The applications, as the values the AI reads, whether they were called back, and the job."""
    data = rdatasets.data("openintro", "resume")
    values = {
        "black_name": data.race == "black",
        "woman_name": data.gender == "f",
        "chicago": data.job_city == "Chicago",
        "military": data.military,
        "experience": data.years_experience,
        "gap": data.employment_holes,
        "college": data.college_degree,
        "study_job": data.worked_during_school,
        "honors": data.honors,
        "special": data.special_skills,
        "computer": data.computer_skills,
        "volunteer": data.volunteer,
        "email": data.has_email_address,
    }
    for name in NAMES:
        if name.startswith("job_"):
            values[name] = data.job_type == name.removeprefix("job_")
        if name.startswith("industry_"):
            values[name] = data.job_industry == name.removeprefix("industry_")
        if name.startswith("spare_"):
            values[name] = 0
    rows = encode_all(pd.DataFrame(values, index=data.index).astype(float), FEATURES)
    return rows, data.received_callback.to_numpy(), data


def build(seed):
    rows, answers, data = load()
    direction = np.array([DIRECTION.get(name, 0) for name in NAMES])
    reads = np.array([not name.startswith("spare_") for name in NAMES])
    model = in_whole_numbers(train(rows, answers, reads, direction, seed), rows, YES_SHARE)
    said_yes = score(model, rows) >= 0
    names = {"white": (data.race == "white").to_numpy(), "Black": (data.race == "black").to_numpy()}

    refused = rows[~said_yes & names["Black"]].copy()
    refused[:, NAMES.index("black_name")] = 0
    without_names = reads & ~np.isin(NAMES, ["black_name", "woman_name"])
    unseen = lambda facts: round(unseen_ranking(rows, answers, facts, direction, seed, data.job_ad_id.to_numpy()), 3)
    shares = lambda yes: {name: round(float(yes[group].mean()), 3) for name, group in names.items()}
    report = {
        "applications": len(rows),
        "real_callbacks": {"called_back": int(answers.sum()), "called_back_share_by_name": shares(answers)},
        "whole-form": {
            "said_yes_share_by_name": shares(said_yes),
            "really_called_back_when_it_says_yes": round(float(answers[said_yes].mean()), 3),
            "really_called_back_when_it_says_no": round(float(answers[~said_yes].mean()), 3),
            "ranking_on_unseen_jobs": unseen(reads),
            "ranking_on_unseen_jobs_without_the_name": unseen(without_names),
            "refused_with_a_name_like_lakisha_or_jamal": len(refused),
            "of_those_a_yes_with_only_the_name_changed": int((score(model, refused) >= 0).sum()),
        },
    }
    return {"whole-form": model}, report


if __name__ == "__main__":
    run("wrenfield", build, __doc__)
