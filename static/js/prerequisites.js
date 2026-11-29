function validate(grid, ms_courses) {

    var state = {
        past: new Set(ms_courses),
        present: new Set(ms_courses),
        past_equiv: new Set(),
        noCredit: new Set(),
        present_equiv: new Set(),
        grad: grad,
        languages: {},
        validity: [],
        labs: null
    };

    var location = {
        year: 0,
        index: 0
    };

    // state.past    = courses finished BEFORE the box being checked (prerequisites must be here)
    // state.present = the same, plus everything in the current term (corequisites may be here)
    for(location.year = 0; location.year<4; location.year++) {
        let year_results = [];
        let year = grid[location.year];

        // Skip tests (taken before this year): they count as done for prerequisites.
        // Placement tests (CS Readiness) give no credit; Credit by Exam does.
        let skipped = year[9] || [];
        addAll(state.present, state.present_equiv, [skipped]);
        addAll(state.past, state.past_equiv, [skipped]);
        skipped.forEach(function (id) {
            if (courses[id].testable === "placement") { state.noCredit.add(id); }
        });

        // Summer (the summer row of a year is the summer *before* that year)
        addAll(state.present, state.present_equiv, [year[0]]);
        location.index = 0;
        year_results.push(checkBox(year[0], state, location));
        addAll(state.past, state.past_equiv, [year[0]]);

        // The main courses + online
        let main = year.slice(1, 9);
        addAll(state.present, state.present_equiv, main);
        if (location.year === 3) {
            state.labs = checkLabs(state);
        }
        for(location.index = 1; location.index < 9; location.index++){
            year_results.push(checkBox(year[location.index], state, location));
        }
        addAll(state.past, state.past_equiv, main);
        year_results.push(skipped.map(function () { return []; }));   // index 9: skip tests
        state.validity.push(year_results);
    }

    // Check conditions depending only on the final courses
    var credited = new Set([...state.past].filter(function (id) { return !state.noCredit.has(id); }));
    grad = checkSimpleConditions(credited, grad);

    // A second physics course (e.g. AP Physics C after AP Physics 1) is a 4th science
    // credit: TJ's diploma page says the 4th science can be any TJ science course.
    var physics = [...credited].filter(function (id) { return hasTag(courses[id], "phys") || hasTag(courses[id], "physhn"); });
    if (grad.sci4 < 1 && physics.length >= 2) {
        grad.sci4 = 1;
    }

    // Check language condition
    state.past.forEach(function(id) {
        let course = courses[id];
        if (course.lang) {
            let language = languageFromName(course.short_name, course);
            if (language in state.languages) {
                state.languages[language] += 1;
            }
            else{
                state.languages[language] = 1;
            }
        }
    });
    // TJ diploma: 3 years of the SAME language (2 + 2 of two languages does not count)
    let max = 0;
    for (language in state.languages) {
        max = Math.max(max, state.languages[language]);
    }
    grad.lang = max;

    return {
        validity: state.validity,
        grad: state.grad,
        labs: state.labs
    };
}

function addAll(set, equivSet, boxes) {
    for (let box of boxes) {
        for (let id of box) {
            set.add(id);
            equivSet.add(courses[id].equivalent);
        }
    }
}

function checkBox(box, state, location) {
    switch(box.length) {
        case 1:
            return [checkCourse(box[0], null, state, location)];
        case 2:
            // Two semester courses: the first semester counts as finished before the second
            return [checkCourse(box[0], null, state, location), checkCourse(box[1], box[0], state, location)];
        default:
            return [];
    }
}

function checkCourse(course_id, other, state, location) {

    course = courses[course_id];

    // Update requirements stuff
    // Computer science must be done before 11th grade
    // (the summer row of junior year is the summer *before* junior year, so it still counts).
    if ((location.year < 2 || (location.year === 2 && location.index === 0)) && course.category === "Computer Science") {
        state.grad.cs = 1;
    }

    // Chemistry in 9th grade (or the summer before) needs AP Precalc or higher by then
    if (course_id === CHEMISTRY && location.year === 0 &&
        !PRECALC_OR_HIGHER.some(function (id) { return state.present.has(id); })) {
        return PRECALC_OR_HIGHER.slice(0, 2).map(function (id) { return [id]; });
    }

    // Update the status
    return checkTree(course.prereqs, state, other);
}

function checkLabs(status) {
    result = {};
    for (var lab_id in labs) {
        let requirements = labs[lab_id].prereqs;
        let recommendations = labs[lab_id].recommended;
        let reqMet = checkTree(requirements, status, null);
        if (reqMet.length === 0 && (recommendations === undefined || recommendations.length === 0)) {
            result[lab_id] = 1; // no recommended courses listed: just "Qualified"
            continue;
        }
        let recMet = checkTree(recommendations, status, null);
        if (reqMet.length === 0) {
            if(recMet.length === 0) {
                result[lab_id] = 2;
            }
            else{
                result[lab_id] = 1;
            }
        }
        else {
            result[lab_id] = 0;
        }
    }
    return result;
}

function checkTree(tree, state, other_sem) {
    if (tree === undefined || tree.length === 0) {
        // No prerequisites? Let it go.
        return [];
    }
    var total_unmet = [];
    for (var i = 0; i < tree.length; i++) {
        // Check every set for matching
        let unmet = [];

        for (var j = 0; j < tree[i].length; j++) {
            let prereq = tree[i][j];
            let isCoreq = false;
            if (prereq.startsWith(COREQ_PREFIX)){
                prereq = prereq.substring(COREQ_PREFIX.length);
                isCoreq = true;
            }
            if (!checkReq(prereq, state, other_sem, isCoreq)) {
                unmet.push(prereq);
            }
        }

        if (unmet.length > 0) {
            total_unmet.push(unmet);
        }
        else {
            return [];
        }
    }

    return total_unmet;
}

function checkReq(prereq, state, other_sem, isCoreq) {
    return state.past.has(prereq) || prereq == other_sem || state.past_equiv.has(prereq) || ((state.present.has(prereq) || state.present_equiv.has(prereq)) && isCoreq);
}