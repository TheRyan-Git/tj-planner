# tj-planner

The **TJ Four Year Planner**, which used to live at `4yearplan.sites.tjhsst.edu`, updated for the **2026-27** TJHSST course offerings and brought back online as a static site on GitHub Pages.

Access it the planner here through [GitHub Pages under Ryan Ke (TheRyan-Git)](https://theryan-git.github.io/tj-planner/)

> **Unofficial.** This is a student-made tool. It is not made, run, or endorsed by TJHSST or Fairfax County Public Schools. Course data comes from public documents and may be out of date; check your plan with your counselor and the official FCPS course catalog.

It looks and works the same as the original by [Daniel Fu (greenturtle1134)](https://github.com/greenturtle1134/tj-planner):

- Drag courses from the catalog into the Freshman–Senior grid.
- Check prerequisites with the green, orange and red icons.
- See which senior labs you qualify for.
- Fill in the graduation-requirement checkboxes.
- Enter middle-school credit.
- GPA calculator (tab on the right edge): enter grades, see GPA so far, projected, max possible, per year, and the average needed for a goal. FCPS scale (HN +0.5, AP/post-AP +1.0), semester courses ½ credit, middle school HS-credit courses (always Algebra 1, plus any later math and language levels) included. Grades save with the plan and Export, but not Share links.
- Swap courses: click/tap one, then a dashed course; or drag onto a placed course. A course from the list dropped on a placed one replaces it (Undo to reverse).
- Use the Summer, Online and Skip tests rows. The grid shrinks to fit them on one screen.
- Skip tests: CS Readiness Assessment (Foundations, counts for prerequisites, no credit) and FCPS World Languages Credit by Exam for all 57 tested languages ("+ Language Credit by Exam": 1-3 credits, Pass, counts toward the language requirement and as the prerequisite for the next level).
- Summer rules from TJ's Class of 2030 FAQ: one course per summer (Self-Directed EPF can be a second), summer CS only before 10th or 11th grade.
- Save/load, export, and autosave.

> Unofficial. Not endorsed or verified by TJHSST or FCPS.

## Features added in the update

- Templates for common 4-year paths (electives left open)
- Tap-to-move for phones; full keyboard support; Undo (Ctrl/Cmd+Z)
- Red ✕ explains what's missing; tap it to list those courses
- Clickable prerequisites (course and lab descriptions): tap one to add it
- Alternatives: select a course to see others that meet the same requirement, tap one to swap
- Tap a graduation requirement to list the courses that count for it
- Credits per year in the header; Share link; Print; Tips & FAQ; Accessibility settings

## What changed from the original

**Why it was down.** The old site needed a Python/Flask server and a CoffeeScript compiler running on TJ's Director hosting. It's now plain HTML/JS built ahead of time. jQuery, Bootstrap 4.4.1 and Font Awesome 5 (the same versions as before) are served from this repo, so no server or CDN can take it down.

**Course data.** All 215 course codes on the [2026-27 TJHSST Course Selection Sheet](https://tjhsst.fcps.edu/courseselection) are included, including semester/year length.

What's new since the 2020 data:
- AP Precalculus AB/BC → AP Calculus sequence
- AP Physics 1 / C M / C M&EM as the physics requirement
- Foundations of CS
- HUM I–III paired courses (treated as corequisites)
- AP Business and AP Cybersecurity
- The new senior research labs and Research Practicum
- Online Campus and 8th-course options

**Required courses / hints.** These follow the 2026-27 Course Planning Sheet:
- Pre-filled: English 9, Biology, Design & Technology and Health & PE 9 (IBET), plus Chemistry and Health & PE 10.
- Grey hints mark the English, history, physics and 4th-science choices.

**Graduation requirements** follow the 2026-27 planning sheet and [TJ diploma requirements](https://tjhsst.fcps.edu/tjhsst-diploma-requirements):
- 4 math credits
- AP Calculus
- 4th social studies (AP Human Geography or a "satisfies World History 1" course)
- 3 levels of one language
- 2 PE credits
- Economics & Personal Finance
- AP Physics
- A 4th science: a (*) course, or a second physics (e.g. AP Physics C after AP Physics 1)
- CS before 11th grade

The old "RS1 first" rule is gone, because RS1 no longer exists.

**Bug fixes:**
- A prerequisite taken in the *same* year used to count as satisfied. Now it has to be in an earlier year, or in the first semester of the same period.
- Corequisites used to be marked with a trailing `C`, which clashes with codes like `3199TC`. They now use a `+` prefix.

**Middle school dialog.** The math choices are now Geometry, Algebra 2 and Precalculus. Korean and Arabic were added.

## Run locally

```bash
pip install -r requirements.txt
python3 build.py
python3 -m http.server -d _site 8000   # http://localhost:8000
```

## Deploy

`.github/workflows/pages.yml` builds and deploys every push to `master`. One-time setup: **Settings → Pages → Source: GitHub Actions**.

## Updating the courses each year

Everything comes from one readable table, **`data/courses.src.txt`**. The comment block at the top explains the columns and the prerequisite syntax. When TJ posts the new Course Selection Sheet:

1. Edit the rows in `data/courses.src.txt`: codes, names, grades, semester `S` / year `Y`, prerequisites and tags.
2. Update `SCHOOL_YEAR` and bump `VERSION` (shown in the page header) in `build.py`. Also update `LAB_INFO`, `MINIMAL`/`HINTS` and `REQUIREMENTS` if those changed.
3. Run `python3 build.py`. It fails with a clear message if a code is duplicated or a prerequisite points to a course that doesn't exist.

Middle-school course codes live in `static/js/constants.js`.

## Data sources and limits

- TJHSST General Info and FAQ, Class of 2030: https://tjhsst.fcps.edu/general-info-and-faq-class-2030
- FCPS World Languages Credit by Exam: https://www.fcps.edu/academics/high/world-languages/credit-exam-world-languages

| Data | Source |
|---|---|
| Codes, names, departments, semester/year, online/8th-course/$ markers, (*) courses | 2026-27 Course Selection Sheet v1.7.26 (official) |
| Required courses, grade placement, requirement checklist | 2026-27 Course Planning Sheet, TJ diploma requirements page (official) |
| Online / 8th course / summer rules | TJ Online Course Policy, TJ Summer School Policy (official) |
| **Prerequisites, elective grade ranges, lab prerequisites** | **Best known.** The FCPS Course Catalog Online, which the original scraped, was returning errors in Nov 2026. Lab prerequisites were carried over from the original data. |

Found something wrong? Use **Report a problem** on the site (it attaches your schedule, version and device), or [open a Data Inaccuracy issue](../../issues/new?template=data-inaccuracy.md).

To also get reports by email or a Google Form, set `PLANNER_FEEDBACK_EMAIL` or `PLANNER_FEEDBACK_FORM` when running `build.py` (for example as repository variables in the Pages workflow).

## Credits

Original planner © 2020 Daniel Fu ([greenturtle1134](https://github.com/greenturtle1134)), MIT License. This repository keeps the original commit history and license.
