#!/usr/bin/env python3
"""Build the static TJ Four Year Planner site into _site/.

    python3 build.py            # builds _site/
    python3 -m http.server -d _site 8000

Steps:
  1. Read the human-edited course table data/courses.src.txt (validated: unique codes,
     prerequisites that point at real courses).
  2. Convert it to the data format the planner's JavaScript uses
     (static/data/courses.json, labs.json, defaults.json).
  3. Render templates/index.html with Jinja2 and copy static/ next to it.

No server is needed at runtime, so the site can be hosted on GitHub Pages.
"""
import itertools
import json
import os
import shutil
import subprocess
import sys
from pathlib import Path

import yaml
from jinja2 import Environment, FileSystemLoader

ROOT = Path(__file__).resolve().parent
SRC = ROOT / "data" / "courses.src.txt"
OUT = ROOT / "_site"

SCHOOL_YEAR = "2026-27"
VERSION = "2.15.0"  # bump when you publish a new data year or feature
MAINTAINER = os.environ.get("PLANNER_MAINTAINER", "TheRyan-Git")
REPO_URL = os.environ.get("PLANNER_REPO_URL", f"https://github.com/{MAINTAINER}/tj-planner")
# Where "Report a problem" sends reports. Leave blank to hide that option.
FEEDBACK_EMAIL = os.environ.get("PLANNER_FEEDBACK_EMAIL", "")
FEEDBACK_FORM_URL = os.environ.get("PLANNER_FEEDBACK_FORM", "")   # e.g. a Google Form link
SITE_URL = os.environ.get("PLANNER_SITE_URL", f"https://{MAINTAINER.lower()}.github.io/tj-planner/")

# Script load order matches the original asset bundle (plain .js first, then the former .coffee files).
SCRIPTS = [
    "constants.js", "course_catalog.js", "gui.js", "interactivity.js", "prerequisites.js", "saving.js",
    "grad_requirements.js", "navigation.js", "placeholder.js", "postload.js", "sort_labs.js", "tap.js", "a11y.js", "extras.js", "gpa.js", "report.js", "cbe.js",
]

# (id, label, number of boxes). Logic lives in static/js/grad_requirements.js and prerequisites.js.
REQUIREMENTS = [
    ("math", "4 Math credits", 4),
    ("calc", "AP Calculus", 1),
    ("history", "4th social studies", 1),
    ("lang", "3 years of a language", 3),
    ("pe", "2 PE credits", 2),
    ("econ", "Econ & Personal Finance", 1),
    ("physics", "AP Physics", 1),
    ("sci4", "4th (*) science", 1),
    ("cs", "CS before 11th grade", 1),
]

DEPT_ORDER = [
    "English", "Social Studies", "Mathematics", "Science", "Computer Science",
    "Technology & Engineering", "World Languages", "Senior Research",
    "Health & PE", "Fine Arts", "General", "Online Campus",
]
LEVELS = {"std", "hn", "ap", "post", "de", "av"}

# Courses that can go in the summer row: HPE, EPF, Foundations of CS (TJ summer school),
# Geometry HN (FCPS summer, for incoming 9th graders), and world languages (non-AP).
SUMMER_OK = {"730000", "740500", "612097", "6120SD", "3184T1", "314336"}

# Senior research labs: prerequisites ("prereqs", any one group) and recommended courses
# ("recommended", any one group). Carried over from the original planner's lab data and
# mapped to 2026-27 course codes; check https://tjhsst.fcps.edu for the current lab pages.
LAB_INFO = {
    "3199R1": dict(prereqs=[["318561"]], recommended=[["3199J1"], ["3199J2"]]),
    "3199T3": dict(prereqs=[["318561"]], recommended=[["319966"], ["319916"], ["3199T6"]]),
    "4260T2": dict(prereqs=[], recommended=[["4260T4"], ["4260T5"]]),
    "4320T3": dict(prereqs=[["4320T6"]], recommended=[["4320T7"], ["4470TJ"]]),
    "4320T5": dict(prereqs=[["4370TJ"], ["4320T8"]], recommended=[["317704"], ["319966"], ["9826T8"]]),
    "4420T2": dict(prereqs=[["4470TJ"]], recommended=[["4420T6"], ["4370TJ"], ["4570TJ"], ["317704"]]),
    "4520T4": dict(prereqs=[["4570TJ"], ["4575TJ"]], recommended=[["4520T9"], ["319862"]]),
    "4610T1": dict(prereqs=[], recommended=[["4320T6"], ["9828T8"], ["8478TJ"], ["4470TJ"], ["4320TT"]]),
    "9826R4": dict(prereqs=[], recommended=[["9828J1"], ["8478TJ"], ["9826T8"], ["9828T8"]]),
}

# Every grid and template uses the same rows, so subjects line up across years:
#   1 English | 2 Social studies (Design & Tech in 9th) | 3 Science | 4 Math
#   5 Health & PE (9th-10th), elective (11th), Senior Research Lab (12th, fixed)
#   6 World language (or elective) | 7 Elective
# courses[year][box]: box 0 = summer, 1-7 = rows above, 8 = online.
MINIMAL = {
    0: {1: "113036", 2: "8403TJ", 3: "431036", 5: "730000"},   # English 9, Design & Tech, Biology, HPE 9 (IBET)
    1: {3: "441036", 5: "740500"},                             # Chemistry 1 HN, HPE 10
}
HINTS = [  # grey text in empty boxes
    {"text": "English 10", "row": 1, "col": 2},
    {"text": "English 11", "row": 1, "col": 3},
    {"text": "English 12", "row": 1, "col": 4},
    {"text": "World History", "row": 2, "col": 2},
    {"text": "US History", "row": 2, "col": 3},
    {"text": "Government", "row": 2, "col": 4},
    {"text": "Physics", "row": 3, "col": 3},
    {"text": "4th Science", "row": 3, "col": 4},
    {"text": "Math", "row": 4, "col": 1},
    {"text": "Math", "row": 4, "col": 2},
    {"text": "Math", "row": 4, "col": 3},
    {"text": "Math", "row": 4, "col": 4},
    {"text": "Language", "row": 6, "col": 1},
    {"text": "Elective", "row": 5, "col": 3},
    {"text": "Elective", "row": 6, "col": 3},
    {"text": "Elective", "row": 7, "col": 3},
    {"text": "Elective", "row": 6, "col": 4},
    {"text": "Elective", "row": 7, "col": 4},
]

# Standard schedules for the Template menu. Same rows as above.
# A list = two semester courses in one period. "online" = Online Campus / 8th course.
# ms = middle school credit: math = how many of Geometry, Algebra 2, Precalc; lang + lang_lvl.
TEMPLATES = {
    # Only required courses and the courses that make each track what it is.
    # Empty periods are left open for your own electives.
    "standard": dict(
        name="Standard: Calc AB, AP Physics 1",
        ms=dict(math="1", lang="french", lang_lvl="2"),
        years=[
            {1: "113036", 2: "8403TJ", 3: "431036", 4: "3135TM", 5: "730000", 6: "513000", 7: "3184T1",
             "online": "6120SD"},
            {1: "114036", 2: "222136", 3: "441036", 4: "316005", 5: "740500", 7: "2219T1"},
            {1: "1150T1", 2: "236036", 3: "4573TJ", 4: "317004"},
            {1: "116036", 2: "244036", 3: "4370TJ", 4: "317707"},
        ]),
    "accelerated": dict(
        name="Accelerated STEM: Calc BC in 10th, Physics C",
        ms=dict(math="2", lang="spanish", lang_lvl="2"),
        years=[
            {1: "113036", 2: "8403TJ", 3: "431036", 4: "3160TN", 5: "730000", 6: "553000", 7: "3184T1"},
            {1: "982003", 2: "234003", 3: "441036", 4: "317704", 5: "740500", 6: "318561", 7: ["2420T1", "2900T1"],
             "online": "6120SD"},
            {1: "119662", 2: "231905", 3: "4570TJ", 4: ["3178DE", "3198DE"], 5: "4470TJ"},
            {1: "119505", 2: "244506", 3: "4370TJ", 4: ["3178D2", "317862"]},
        ]),
    "humanities": dict(
        name="Humanities: HUM I-III, Calc AB, 4 yrs Latin",
        ms=dict(math="1", lang="latin", lang_lvl="1"),
        years=[
            {1: "113036", 2: "8403TJ", 3: "431036", 4: "3135TM", 5: "730000", 6: "532000", 7: "3184T1",
             "online": "6120SD"},
            {1: "982003", 2: "234003", 3: "441036", 4: "316005", 5: "740500", 6: "533000"},
            {1: "119662", 2: "231905", 3: "4573TJ", 4: "317004", 5: ["2420T1", "2900T1"], 6: "5340DE"},
            {1: "119505", 2: "244506", 3: "427004", 4: "319204", 6: "537004"},
        ]),
    "life_science": dict(
        name="Life science: AP Bio, DNA Science, Biotech lab",
        ms=dict(math="1", lang="chinese", lang_lvl="1"),
        lab="4320T3",
        years=[
            {1: "113036", 2: "8403TJ", 3: "431036", 4: "3135TM", 5: "730000", 6: "582000", 7: "3184T1"},
            {1: "114036", 2: "222136", 3: "441036", 4: "316005", 5: "740500", 6: "583000", 7: "4370TJ",
             "online": "6120SD"},
            {1: "1150T1", 2: "231904", 3: "4573TJ", 4: "317004", 5: ["4320T6", "4320T7"], 6: "2996T1"},
            {1: "116036", 2: "244504", 3: "4470TJ", 4: "319204"},
        ]),
    "language_switch": dict(
        name="Switch languages: Spanish before TJ, Chinese 1-3",
        ms=dict(math="1", lang="spanish", lang_lvl="2"),
        years=[
            {1: "113036", 2: "8403TJ", 3: "431036", 4: "3135TM", 5: "730000", 6: "581000", 7: "3184T1",
             "online": "6120SD"},
            {1: "114036", 2: "222136", 3: "441036", 4: "3160TN", 5: "740500", 6: "582000", 7: "2219T1"},
            {1: "1150T1", 2: "236036", 3: "4573TJ", 4: "317704", 5: "4470TJ", 6: "583000"},
            {1: "119504", 2: "244504", 3: "4570TJ", 4: ["3178DE", "3198DE"]},
        ]),
}


# --------------------------------------------------------------------------- course table


def parse_grades(text):
    if "-" in text:
        lo, hi = (int(x) for x in text.split("-"))
        return list(range(lo, hi + 1))
    return [int(text)]


def parse_req(text):
    """'A,B;C' -> [['A','B'],['C']]  (AND of OR-groups)."""
    text = text.strip()
    if not text:
        return []
    return [[t.strip() for t in grp.split(",") if t.strip()] for grp in text.split(";")]


def lang_rows(line):
    _, rest = line.split(None, 1)
    parts = [p.strip() for p in rest.split("|")]
    lang = parts[0]

    def toks(text):
        out = []
        for t in text.split():
            code, _, name = t.partition(":")
            out.append((code, name.replace("_", " ")))
        return out

    core = parts[1].split()
    upper = toks(parts[2]) if len(parts) > 2 else []
    aps = toks(parts[3]) if len(parts) > 3 else []
    out = []
    for lvl, code in enumerate(core, start=1):
        if code == "-":
            out.append(dict(code=f"MS{lang[:3].upper()}{lvl}", name=f"{lang} {lvl} (taken before TJ)",
                            dept="World Languages", grades=[7, 8], sem=False, level="std", prereq=[], coreq=[],
                            tags=["lang", "pre"], lang=lang, langLevel=lvl,
                            note="Middle school credit only."))
            continue
        out.append(dict(code=code, name=f"{lang} {lvl}", dept="World Languages", grades=[9, 10, 11, 12],
                        sem=False, level="std", prereq=[] if lvl == 1 else [[f"lang:{lang}:{lvl - 1}"]],
                        coreq=[], tags=["lang"], lang=lang, langLevel=lvl, note=""))
    nxt = 4
    for code, name in upper:
        if code.endswith("60"):
            out.append(dict(code=code, name=f"{lang} for Careers HN", dept="World Languages", grades=[10, 11, 12],
                            sem=False, level="hn", prereq=[[f"lang:{lang}:3"]], coreq=[], tags=["lang"],
                            lang=lang, langLevel=4, note="Level 4 option."))
            continue
        lvl, nxt = nxt, nxt + 1
        out.append(dict(code=code, name=name or f"{lang} {lvl} HN", dept="World Languages", grades=[10, 11, 12],
                        sem=False, level="de" if "DE" in (name or "") else "hn",
                        prereq=[[f"lang:{lang}:{lvl - 1}"]], coreq=[], tags=["lang"], lang=lang, langLevel=lvl,
                        note=""))
    for code, name in aps:
        prereq = [[f"lang:{lang}:4"]]
        if "Literature" in name:
            prereq = [[c for c, n in aps if "Language" in n]]
        out.append(dict(code=code, name=name, dept="World Languages", grades=[10, 11, 12], sem=False,
                        level="ap", prereq=prereq, coreq=[], tags=["lang"], lang=lang, langLevel=6, note=""))
    return out


# FCPS World Languages Credit by Exam (fcps.edu "World Languages Credit By Exam", 2026-27).
# Exam name -> the planner's language name (so credits stack with TJ courses in that language).
CBE_LANGUAGES = {
    "American Sign Language": "ASL", "Amharic": "Amharic", "Arabic (Modern Standard)": "Arabic",
    "Armenian": "Armenian", "Bengali": "Bengali", "Cabo Verdean": "Cabo Verdean", "Chin (Hakha)": "Chin",
    "Chuukese": "Chuukese", "Classical Latin": "Latin", "Czech": "Czech", "Filipino (Tagalog)": "Filipino",
    "French": "French", "German": "German", "Greek": "Greek", "Gujarati": "Gujarati",
    "Haitian Creole": "Haitian Creole", "Hawaiian": "Hawaiian", "Hebrew": "Hebrew", "Hindi": "Hindi",
    "Hmong": "Hmong", "Ilocano": "Ilocano", "Italian": "Italian", "Japanese": "Japanese", "Kannada": "Kannada",
    "Khmer": "Khmer", "Korean": "Korean", "Malayalam": "Malayalam", "Mandarin (Simplified)": "Chinese",
    "Mandarin (Traditional)": "Chinese", "Marathi": "Marathi", "Marshallese": "Marshallese",
    "Mongolian": "Mongolian", "Nepali": "Nepali", "Pashto": "Pashto", "Persian/Farsi": "Persian",
    "Polish": "Polish", "Portuguese (Brazilian)": "Portuguese", "Punjabi": "Punjabi", "Russian": "Russian",
    "Samoan": "Samoan", "Sanskrit": "Sanskrit", "Somali (Maay Maay)": "Somali", "Somali (Maxaa)": "Somali",
    "Spanish": "Spanish", "Swahili": "Swahili", "Tamil": "Tamil", "Telugu": "Telugu", "Thai": "Thai",
    "Tigrinya": "Tigrinya", "Turkish": "Turkish", "Twi": "Twi", "Ukrainian": "Ukrainian", "Urdu": "Urdu",
    "Vietnamese": "Vietnamese", "Yoruba": "Yoruba", "Yup'ik": "Yupik", "Zomi": "Zomi",
}


def cbe_courses():
    """One hidden course per language and level (1-3). They only go in the Skip tests row,
    and count toward 'lang:X:n' prerequisites like the matching TJ course."""
    out = []
    for lang in sorted(set(CBE_LANGUAGES.values())):
        slug = "".join(ch for ch in lang.upper() if ch.isalnum())[:8]
        for lvl in (1, 2, 3):
            out.append(dict(code=f"CBE{slug}{lvl}", name=f"{lang} {lvl} (exam)", dept="World Languages",
                            grades=[7, 8, 9, 10, 11, 12], sem=False, level="std", prereq=[], coreq=[],
                            tags=["lang", "cbe"], lang=lang, langLevel=lvl,
                            note="Earned on the FCPS World Languages Credit by Exam. Recorded as Pass: counts as credit, not in GPA."))
    return out


def load_courses():
    courses = []
    for n, raw in enumerate(SRC.read_text(encoding="utf-8").splitlines(), start=1):
        line = raw.strip()
        if not line or line.startswith("#"):
            continue
        if line.startswith("@lang"):
            courses.extend(lang_rows(line))
            continue
        cols = [c.strip() for c in line.split("|")]
        if len(cols) != 10:
            sys.exit(f"{SRC.name}:{n}: expected 10 columns, got {len(cols)}")
        code, name, dept, grades, length, level, prereq, coreq, tags, note = cols
        if level not in LEVELS:
            sys.exit(f"{SRC.name}:{n}: unknown level {level!r}")
        if length not in ("Y", "S"):
            sys.exit(f"{SRC.name}:{n}: len must be Y or S")
        if dept not in DEPT_ORDER:
            sys.exit(f"{SRC.name}:{n}: unknown department {dept!r}")
        tag_list, lang, lang_level = [], None, None
        for t in tags.split():
            if t.startswith("lang="):
                lang, lvl = t[5:].split(":")
                lang_level = 6 if lvl == "AP" else int(lvl)
                tag_list.append("lang")
            else:
                tag_list.append(t)
        c = dict(code=code, name=name, dept=dept, grades=parse_grades(grades), sem=(length == "S"), level=level,
                 prereq=parse_req(prereq), coreq=parse_req(coreq), tags=tag_list, note=note)
        if lang:
            c["lang"], c["langLevel"] = lang, lang_level
        courses.append(c)

    courses.extend(cbe_courses())
    codes = [c["code"] for c in courses]
    dupes = sorted({c for c in codes if codes.count(c) > 1})
    if dupes:
        sys.exit(f"duplicate course codes: {dupes}")
    if any(c.startswith("+") for c in codes):
        sys.exit("course codes may not start with '+' (used to mark corequisites)")
    known = set(codes)
    langs = {(c.get("lang"), c.get("langLevel")) for c in courses if c.get("lang")}
    for c in courses:
        for grp in c["prereq"] + c["coreq"]:
            for tok in grp:
                if tok.startswith("lang:"):
                    _, lang, lvl = tok.split(":")
                    if (lang, int(lvl)) not in langs:
                        sys.exit(f"{c['code']}: no course for {tok}")
                elif tok not in known:
                    sys.exit(f"{c['code']}: prerequisite {tok} is not a known course code")
    return courses


# --------------------------------------------------------------------------- conversion


def expand_token(tok, courses, self_code=None):
    """A token becomes the list of course codes that satisfy it."""
    if tok.startswith("lang:"):
        _, lang, lvl = tok.split(":")
        return [c["code"] for c in courses
                if c.get("lang") == lang and c["langLevel"] == int(lvl) and c["code"] != self_code]
    return [tok]


def to_dnf(prereq, coreq, courses, keep, self_code=None):
    """AND-of-OR groups -> the planner's OR-of-AND lists. Corequisites get a '+' prefix.
    Codes not in `keep` (e.g. senior labs, which aren't draggable courses) are dropped."""
    groups = [[code for tok in g for code in expand_token(tok, courses, self_code) if code in keep] for g in prereq]
    groups += [["+" + code for tok in g for code in expand_token(tok, courses, self_code) if code in keep] for g in coreq]
    groups = [g for g in groups if g]
    if not groups:
        return []
    return [list(combo) for combo in itertools.product(*groups)]


def describe(expr, by_code, coreq=False):
    def tok_name(tok):
        if tok.startswith("lang:"):
            _, lang, lvl = tok.split(":")
            return f"{lang} {lvl}"
        return f"{by_code[tok]['name']} ({tok})"
    parts = [" or ".join(tok_name(t) for t in g) for g in expr]
    text = "; and ".join(parts)
    return f"{text} (may be taken at the same time)" if (coreq and text) else text


WEIGHT = {"std": 0.0, "hn": 0.5, "ap": 1.0, "post": 1.0, "de": 1.0, "av": 1.0}


def ap_class(c):
    if c["level"] == "ap":
        return "ap"
    if c["level"] in ("post", "av") or (c["level"] == "de" and c["dept"] == "Mathematics"):
        return "post"
    return "pre"


def convert(courses):
    by_code = {c["code"]: c for c in courses}
    keep = {c["code"] for c in courses if c["code"] != "MSALG1" and c["dept"] != "Senior Research"}
    out = {}
    for c in courses:
        if c["code"] not in keep:
            continue
        prereq_text = describe(c["prereq"], by_code)
        coreq_text = describe(c["coreq"], by_code, coreq=True)
        online_only = c["dept"] == "Online Campus" or "online" in c["tags"] or "eighth" in c["tags"]
        desc = c.get("note") or ""
        out[c["code"]] = {
            "id": c["code"],
            "num": c["code"],
            "full_name": c["name"] + (" (semester)" if c["sem"] else ""),
            "short_name": c["name"],
            "category": c["dept"],
            "ap": ap_class(c),
            "weight": WEIGHT[c["level"]],
            "semester": c["sem"],
            "availability": [g in c["grades"] for g in (9, 10, 11, 12)],
            "grades": [str(g) for g in c["grades"] if g >= 9] or ["middle school"],
            "prereq_string": "; and ".join(x for x in (prereq_text, coreq_text) if x),
            "req_groups": [g for g in (
                [{"when": "before", "ids": [x for t in grp for x in expand_token(t, courses, c["code"]) if x in keep]}
                 for grp in c["prereq"]] +
                [{"when": "with", "ids": [x for t in grp for x in expand_token(t, courses, c["code"]) if x in keep]}
                 for grp in c["coreq"]]) if g["ids"]],
            "prereqs": to_dnf(c["prereq"], c["coreq"], courses, keep, c["code"]),
            "equivalent": c["code"],
            "summer": c["code"] in SUMMER_OK or (bool(c.get("lang")) and c["level"] != "ap"
                                                 and "pre" not in c["tags"] and "cbe" not in c["tags"]),
            "online": False,
            "online_only": online_only,
            "skiptest": False,
            # Courses you can test out of (row "Skip tests"):
            #   placement = CS Readiness Assessment: counts for prerequisites, no credit
            #   credit    = FCPS World Languages Credit by Exam: real credit (levels 1-3)
            "testable": ("placement" if c["code"] == "3184T1" else
                         "credit" if c.get("lang") and c.get("langLevel", 9) <= 3 and "pre" not in c["tags"]
                         else None),
            "approval": False,
            "description": desc,
            "tags": c["tags"],
            "hidden": "pre" in c["tags"] or "cbe" in c["tags"],
            **({"lang": c["lang"]} if c.get("lang") else {}),
        }
    return out


def convert_labs(courses):
    by_code = {c["code"]: c for c in courses}
    labs = {}
    for c in courses:
        if c["dept"] != "Senior Research" or c["code"] == "9828R4":
            continue   # Research Practicum is the "Research Practicum (Mentorship)?" checkbox, not a lab
        info = LAB_INFO.get(c["code"], dict(prereqs=[], recommended=[]))
        labs[c["code"]] = {
            "num": c["code"],
            "full_name": c["name"].replace(" TJ AV", ""),
            "short_name": c["name"].replace(" TJ AV", ""),
            "prereqs": info["prereqs"],
            "recommended": info["recommended"],
            "description": "",
        }
        for grp in info["prereqs"] + info["recommended"]:
            for code in grp:
                if code not in by_code:
                    sys.exit(f"lab {c['code']}: unknown course {code}")
    return labs


def defaults(planner_courses):
    def year(y):
        boxes = [[] for _ in range(9)]
        for box, code in MINIMAL.get(y, {}).items():
            boxes[box] = [code]
        return boxes

    def template_years(key, t):
        out = []
        for y, spec in enumerate(t["years"]):
            boxes = [[] for _ in range(9)]
            for box, val in spec.items():
                idx = {"summer": 0, "online": 8}.get(box, box)
                codes = val if isinstance(val, list) else [val]
                for code in codes:
                    if code not in planner_courses:
                        sys.exit(f"template {key}: unknown course {code}")
                if len(codes) == 2 and not all(planner_courses[c]["semester"] for c in codes):
                    sys.exit(f"template {key}: two courses in one period must both be semester courses")
                if y == 3 and idx == 5:
                    sys.exit(f"template {key}: senior period 5 is the research lab")
                boxes[idx] = codes
            out.append(boxes)
        return out

    states = {"minimal": {
        "settings": {"math": "0", "lang": "none", "lang_lvl": None, "epf": False, "mentorship": False, "lab": None},
        "courses": [year(y) for y in range(4)],
    }}
    for key, t in TEMPLATES.items():
        states[key] = {
            "settings": {**t["ms"], "epf": False, "mentorship": False, "lab": t.get("lab")},
            "courses": template_years(key, t),
        }
    return {"states": states, "hints": HINTS}


# --------------------------------------------------------------------------- render


def git_version():
    def run(*args):
        try:
            return subprocess.run(["git", *args], cwd=ROOT, capture_output=True, text=True, check=True).stdout.strip()
        except (subprocess.CalledProcessError, FileNotFoundError):
            return ""
    commit = run("rev-parse", "HEAD")
    return commit[:7] or VERSION, (f"{REPO_URL}/commit/{commit}" if commit else REPO_URL)


def kebab(string):
    return string.lower().replace(" ", "-")


def main():
    courses = load_courses()
    planner_courses = convert(courses)
    labs = convert_labs(courses)
    info = yaml.safe_load((ROOT / "info.yml").read_text())

    for cat in {c["category"] for c in planner_courses.values()}:
        if cat not in info["categories"]:
            sys.exit(f"category {cat!r} is missing from info.yml")

    categorized = []
    for category in info["categories"]:
        items = [c for c in planner_courses.values() if c["category"] == category and not c["hidden"]]
        for c in items:
            c["ap_class"] = {"ap": "course--ap", "post": "course--post-ap"}.get(c["ap"], "pre-ap")
            c["category_class"] = "course--" + kebab(category)
        categorized.append((category, items))

    if OUT.exists():
        shutil.rmtree(OUT)
    shutil.copytree(ROOT / "static", OUT / "static")
    data_dir = OUT / "static" / "data"
    data_dir.mkdir(parents=True, exist_ok=True)
    clean = {k: {kk: vv for kk, vv in v.items() if kk not in ("ap_class", "category_class")} for k, v in planner_courses.items()}
    (data_dir / "courses.json").write_text(json.dumps(clean, indent=1, ensure_ascii=False))
    (data_dir / "labs.json").write_text(json.dumps(labs, indent=1, ensure_ascii=False))
    (data_dir / "defaults.json").write_text(json.dumps(defaults(planner_courses), indent=1))

    cache_key, version_url = git_version()  # commit id: changes every deploy so browsers fetch fresh files
    env = Environment(loader=FileSystemLoader(ROOT / "templates"), autoescape=True)
    env.globals["courses_by_id"] = planner_courses
    html = env.get_template("index.html").render(
        categories=info["categories"], categorized=categorized, courses=planner_courses, labs=labs,
        kebab=kebab, info=info, version=VERSION, cache_key=cache_key, version_url=version_url, requirements=REQUIREMENTS,
        scripts=SCRIPTS, feedback_email=FEEDBACK_EMAIL, feedback_form=FEEDBACK_FORM_URL, templates=[(k, t["name"]) for k, t in TEMPLATES.items()], school_year=SCHOOL_YEAR, maintainer=MAINTAINER, repo_url=REPO_URL, site_url=SITE_URL,
    )
    (OUT / "index.html").write_text(html, encoding="utf-8")
    report_js = OUT / "static" / "js" / "report.js"
    report_js.write_text(report_js.read_text().replace("{{FEEDBACK_EMAIL}}", FEEDBACK_EMAIL))
    (OUT / ".nojekyll").write_text("")
    print(f"built {OUT.relative_to(ROOT)}/: {len(planner_courses)} courses, {len(labs)} labs, version {VERSION}")


if __name__ == "__main__":
    main()
