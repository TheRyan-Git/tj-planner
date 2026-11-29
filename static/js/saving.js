function getSettings() {
    return {
        math: $("#ms-math").val(),
        lang: $("#ms-lang").val(),
        lang_lvl: $("#ms-lang-level").val(),
        epf: $("#ms-epf-yes").prop("checked"),
        mentorship: $("#mentorshipCheck").is(":checked"),
        lab: chosenLab,
        gpa: gpaState
    }; 
}

function setSettings(settings) {
    $("#ms-math").val(settings.math);
    $("#ms-lang").val(settings.lang);
    $("#ms-lang-level").val(settings.lang_lvl);
    if(settings.epf) {
        $("#ms-epf-yes").click();
    }
    else{
        $("#ms-epf-no").click();
    }
    $("#mentorshipCheck").prop("checked", settings.mentorship);
    chosenLab = (settings.lab && labs[settings.lab]) ? settings.lab : null;
    // Grades only change when the loaded plan has them (shared links and templates don't)
    if (settings.gpa) { gpaState = normalizeGPA(settings.gpa); $("#gpa-goal").val(gpaState.goal); }
    updateMentorship();
}

function getJSON() {
    return {
        settings: getSettings(),
        courses: readCourses()
    };
}

function loadJSON(saved) {
    if (typeof tapClear === "function") {
        tapClear();
    }
    setSettings(saved.settings);
    setCourses(saved.courses);
    onUpdate();
}

function getString() {
    return JSON.stringify(getJSON());
}

function loadString(string) {
    var saved;
    try {
        saved = JSON.parse(string);
        if (!saved || !saved.settings || !Array.isArray(saved.courses) || saved.courses.length !== 4) {
            throw new Error("bad shape");
        }
    } catch (e) {
        if (typeof notify === "function") {
            notify("That saved schedule couldn't be read.");
        }
        throw e;
    }
    // Pad missing boxes so a cut-off save still loads
    saved.courses = saved.courses.map(function (year) {
        var y = Array.isArray(year) ? year.slice(0, 10) : [];
        while (y.length < 10) { y.push([]); }
        return y.map(function (box) { return Array.isArray(box) ? box : []; });
    });
    loadJSON(saved);
}

function saveToBox() {
    $("#save-area").val(getString());
}

function loadFromBox() {
    try { loadString($("#save-area").val()); } catch (e) { /* message already shown */ }
}

function saveToClip() {
    navigator.clipboard.writeText(getString());
}

function loadFromClip() {
    navigator.clipboard.readText().then(function (clipText) {
        try { loadString(clipText); } catch (e) { /* message already shown */ }
    });
}

function exportSummary() {
    var text = getScheduleString(readCourses());
    if ($("#export-gpa").is(":checked")) { text += "\n" + gpaExportText(); }
    text += "\n\nMade with the unofficial TJ Four Year Planner (not affiliated with TJHSST or FCPS).";
    $("#export-area").text(text);
    $("#print-gpa").text($("#export-gpa").is(":checked") ? gpaExportText() : "");
}

function getScheduleString(schedule) {
    let lines = [];
    for(let i = 0; i<4; i++) {
        let row = schedule[i];
        lines.push("GRADE " + (i + 9));
        for(let j = 0; j < 10; j++) {
            let box_string = stringifyPeriod(row[j]);
            if(box_string.length > 0) {
                if(j == 0) {
                    box_string = "Summer: " + box_string;
                }
                else if (j == 8) {
                    box_string = "Online: " + box_string;
                }
                else if (j == 9) {
                    box_string = "Skip test (before this year): " + box_string;
                }
                lines.push(" - " + box_string);
            }
        }
    }
    return lines.join("\n");
}

function stringifyPeriod(period) {
    var grades = $("#export-gpa").is(":checked");
    return period.map(function (id) { return getCourseNameString(courses[id]) + (grades ? gradeTag(id) : ""); }).join(" | ");
}

function autosave() {
    var current = getString();
    historyPush(current);
    if (typeof(Storage) !== "undefined") {
        localStorage.setItem("autosaved-2026-27", current);
    }
}

// Undo: every change to the plan is saved here (up to 50 steps)
var planHistory = [];

function historyPush(state) {
    if (planHistory[planHistory.length - 1] !== state) {
        planHistory.push(state);
        if (planHistory.length > 50) {
            planHistory.shift();
        }
    }
    $("#undo-btn").prop("disabled", planHistory.length < 2);
}

function undo() {
    if (planHistory.length < 2) {
        return;
    }
    planHistory.pop();
    loadString(planHistory[planHistory.length - 1]);
    if (typeof announce === "function") {
        announce("Undone.");
    }
}

function loadTemplate() {
    let key = $("#template-select").val();
    if (!key) {
        notify("Pick a template from the menu first.");
        return;
    }
    if (!defaults.states[key]) {
        notify("That template didn't load. Refresh the page and try again.");
        return;
    }
    loadJSON(defaults.states[key]);
    notify("Filled in: " + $("#template-select option:selected").text() + ".", true);
}
