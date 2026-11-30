// GPA calculator: FCPS scale. Grades are saved with the plan (settings.gpa) but left out of
// share links and problem reports.

var GRADE_POINTS = {"A": 4.0, "A-": 3.7, "B+": 3.3, "B": 3.0, "B-": 2.7, "C+": 2.3, "C": 2.0,
                    "C-": 1.7, "D+": 1.3, "D": 1.0, "F": 0.0};
var GRADE_LIST = Object.keys(GRADE_POINTS);
var LEVELS = [[0, "Regular"], [0.5, "HN"], [1, "AP"]];
var YEAR_NAMES = ["9th grade", "10th grade", "11th grade", "12th grade"];

var gpaState = {g: {}, w: {}, assume: "A", ms: true, goal: ""};

function normalizeGPA(s) {
    s = (s && typeof s === "object") ? s : {};
    return {
        g: (s.g && typeof s.g === "object") ? s.g : {},
        w: (s.w && typeof s.w === "object") ? s.w : {},
        assume: GRADE_POINTS.hasOwnProperty(s.assume) ? s.assume : "A",
        ms: s.ms !== false,
        goal: s.goal || ""
    };
}

// Every graded course in the plan, in order.
function gpaEntries() {
    var list = [];
    function add(key, name, credit, weight, group, where) {
        list.push({key: key, name: name, credit: credit,
                   weight: gpaState.w.hasOwnProperty(key) ? gpaState.w[key] : weight,
                   group: group, where: where || ""});
    }
    // Middle school courses for high school credit (FCPS counts these unless expunged)
    if (gpaState.ms) {
        // Every TJ student has Algebra 1 before TJ; it's on the transcript and in the GPA.
        // Most take Algebra 1 HN in middle school; switch the level if yours was regular.
        add("MSALG1", "Algebra 1", 1, 0.5, -1);
        var n = parseInt($("#ms-math").val()) || 0;
        for (var i = 0; i < n; i++) {
            var m = courses[MATHS[i]];
            if (m) { add(m.id, m.short_name, 1, m.weight, -1); }
        }
        var lang = $("#ms-lang").val();
        if (lang && lang !== "none") {
            var lvl = parseInt($("#ms-lang-level").val()) || 0;
            for (var k = 0; k < lvl; k++) {
                var l = courses[LANGUAGE[lang][k]];
                if (l) { add(l.id, l.short_name, 1, l.weight, -1); }
            }
        }
        if ($("#ms-epf-yes").is(":checked") && courses[SELF_EPF]) {
            add(SELF_EPF, courses[SELF_EPF].short_name, 1, courses[SELF_EPF].weight, -1);
        }
    }
    var grid = readCourses();
    for (var y = 0; y < 4; y++) {
        for (var b = 0; b < 9; b++) {          // box 9 = skip tests: no grade
            (grid[y][b] || []).forEach(function (id) {
                var c = courses[id];
                if (!c) { return; }
                add(c.id, c.short_name, c.semester ? 0.5 : 1, c.weight, y,
                    b === 0 ? "summer" : b === 8 ? "online" : "");
            });
        }
        if (y === 3) {
            if ($("#mentorshipCheck").is(":checked")) {
                add("practicum", "Research Practicum", 1, 0.5, 3);
            } else {
                var labName = (typeof chosenLab !== "undefined" && chosenLab && labs[chosenLab])
                    ? labs[chosenLab].name : "Senior Research Lab";
                add("lab", labName, 1, 0.5, 3);
            }
        }
    }
    return list;
}

function points(grade, weight, weighted) {
    var p = GRADE_POINTS[grade];
    return (weighted && grade !== "F") ? p + weight : p;
}

// mode: "graded" (only courses with grades), "assume" (others at the assumed grade), "max" (others A)
function computeGPA(list, mode) {
    var w = 0, u = 0, cr = 0;
    list.forEach(function (e) {
        var g = gpaState.g[e.key];
        if (g === "P") { return; }
        if (!g) {
            if (mode === "graded") { return; }
            g = mode === "max" ? "A" : gpaState.assume;
        }
        w += points(g, e.weight, true) * e.credit;
        u += points(g, e.weight, false) * e.credit;
        cr += e.credit;
    });
    return {w: cr ? w / cr : null, u: cr ? u / cr : null, credits: cr};
}

function fmt(x) { return x === null ? "–" : x.toFixed(2); }

// Average letter grade needed on ungraded courses to reach a weighted goal
function neededFor(list, goal) {
    var have = 0, cr = 0, restCr = 0, restW = 0;
    list.forEach(function (e) {
        var g = gpaState.g[e.key];
        if (g === "P") { return; }
        cr += e.credit;
        if (g) { have += points(g, e.weight, true) * e.credit; }
        else { restCr += e.credit; restW += e.weight * e.credit; }
    });
    if (!restCr) { return null; }
    var need = (goal * cr - have - restW) / restCr;   // unweighted average needed
    if (need <= 0) { return "any passing grade"; }
    if (need > 4) { return "out of reach with this plan"; }
    for (var i = GRADE_LIST.length - 1; i >= 0; i--) {
        if (GRADE_POINTS[GRADE_LIST[i]] >= need - 1e-9) { return "about " + GRADE_LIST[i] + " average (" + need.toFixed(2) + ")"; }
    }
    return null;
}

function gpaSummary() {
    var list = gpaEntries();
    return {list: list, graded: computeGPA(list, "graded"), proj: computeGPA(list, "assume"),
            max: computeGPA(list, "max")};
}

function gradeSelect(key, value) {
    var opts = '<option value="">—</option>' + GRADE_LIST.map(function (g) {
        return '<option' + (g === value ? " selected" : "") + '>' + g + '</option>';
    }).join("") + '<option value="P"' + (value === "P" ? " selected" : "") + '>P/no GPA</option>';
    return '<select class="custom-select custom-select-sm gpa-grade" data-key="' + key + '" aria-label="Grade">' + opts + '</select>';
}
function levelSelect(key, weight) {
    return '<select class="custom-select custom-select-sm gpa-level" data-key="' + key + '" aria-label="Level">' +
        LEVELS.map(function (l) { return '<option value="' + l[0] + '"' + (l[0] === weight ? " selected" : "") + '>' + l[1] + '</option>'; }).join("") +
        '</select>';
}

function renderGPA() {
    if (!$("#gpaPanel").hasClass("show") && !$("#gpaPanel").hasClass("showing")) { return; }
    var s = gpaSummary();
    $("#gpa-so-far").html(fmt(s.graded.w) + "<small>W</small> " + fmt(s.graded.u) + "<small>UW</small>");
    $("#gpa-so-far-note").text(s.graded.credits ? s.graded.credits + " credits graded" : "Enter grades below");
    $("#gpa-proj").html(fmt(s.proj.w) + "<small>W</small> " + fmt(s.proj.u) + "<small>UW</small>");
    $("#gpa-max").html(fmt(s.max.w) + "<small>W</small> " + fmt(s.max.u) + "<small>UW</small>");
    $("#gpa-max-note").text(s.max.credits + " credits planned");
    $("#gpa-assume").val(gpaState.assume);
    $("#gpa-ms").prop("checked", gpaState.ms);
    var goal = parseFloat(gpaState.goal);
    var need = goal ? neededFor(s.list, goal) : null;
    $("#gpa-need").text(goal ? (need ? "You need " + need + " on the rest." : "Every course already has a grade.") : "");

    var html = "";
    [-1, 0, 1, 2, 3].forEach(function (grp) {
        var rows = s.list.filter(function (e) { return e.group === grp; });
        if (!rows.length) { return; }
        var yr = computeGPA(rows, "assume");
        html += '<tr class="gpa-year"><th colspan="2">' + (grp < 0 ? "Middle school (HS credit)" : YEAR_NAMES[grp]) +
                '</th><th class="text-right">' + fmt(yr.w) + ' W</th></tr>';
        rows.forEach(function (e) {
            var g = gpaState.g[e.key] || "";
            html += '<tr><td class="gpa-name">' + $("<span>").text(e.name).html() +
                    (e.credit < 1 ? ' <span class="badge badge-light">½</span>' : "") +
                    (e.where ? ' <span class="badge badge-light">' + e.where + '</span>' : "") +
                    '</td><td>' + levelSelect(e.key, e.weight) + '</td><td>' + gradeSelect(e.key, g) + '</td></tr>';
        });
    });
    $("#gpa-table tbody").html(html || '<tr><td colspan="3" class="text-muted">Add courses to the grid first.</td></tr>');
}

function gpaChanged() {
    renderGPA();
    if (typeof autosave === "function") { autosave(); }
}

// Text for Export
function gpaExportText() {
    var s = gpaSummary();
    var lines = ["", "GPA (FCPS scale: HN +0.5, AP +1.0)"];
    if (s.graded.credits) {
        lines.push(" - So far: " + fmt(s.graded.w) + " weighted / " + fmt(s.graded.u) + " unweighted (" + s.graded.credits + " credits graded)");
    }
    lines.push(" - Projected (rest at " + gpaState.assume + "): " + fmt(s.proj.w) + " weighted / " + fmt(s.proj.u) + " unweighted");
    lines.push(" - Max possible: " + fmt(s.max.w) + " weighted / " + fmt(s.max.u) + " unweighted (" + s.max.credits + " credits)");
    var goal = parseFloat(gpaState.goal);
    if (goal) {
        var need = neededFor(s.list, goal);
        if (need) { lines.push(" - Goal " + goal.toFixed(2) + " weighted: need " + need + " on the rest"); }
    }
    var ms = s.list.filter(function (e) { return e.group === -1; });
    if (ms.length) {
        lines.push(" - Middle school: " + ms.map(function (e) { return e.name + (gpaState.g[e.key] ? " [" + gpaState.g[e.key] + "]" : ""); }).join(", "));
    }
    var lab = s.list.filter(function (e) { return e.key === "lab" || e.key === "practicum"; })[0];
    if (lab && gpaState.g[lab.key]) { lines.push(" - " + lab.name + " [" + gpaState.g[lab.key] + "]"); }
    return lines.join("\n");
}
function gradeTag(id) {
    var g = gpaState.g[id];
    return g ? " [" + g + "]" : "";
}

// Plan without grades, for share links and problem reports
function getPublicString() {
    var j = getJSON();
    delete j.settings.gpa;
    return JSON.stringify(j);
}

$(function () {
    // Escape closes the panel even when focus has moved outside it
    $(document).on("keydown", function (e) {
        if (e.key === "Escape" && $("#gpaPanel").hasClass("show")) { $("#gpaPanel").modal("hide"); }
    });
    $("#gpaPanel")
        .on("show.bs.modal", function () { $(this).addClass("showing"); renderGPA(); })
        .on("shown.bs.modal", function () { $(this).removeClass("showing"); });
    $(document).on("change", ".gpa-grade", function () {
        var k = $(this).data("key") + "", v = $(this).val();
        if (v) { gpaState.g[k] = v; } else { delete gpaState.g[k]; }
        gpaChanged();
    });
    $(document).on("change", ".gpa-level", function () {
        gpaState.w[$(this).data("key") + ""] = parseFloat($(this).val());
        gpaChanged();
    });
    $("#gpa-assume").on("change", function () { gpaState.assume = $(this).val(); gpaChanged(); });
    $("#gpa-ms").on("change", function () { gpaState.ms = this.checked; gpaChanged(); });
    $("#gpa-goal").on("input", function () { gpaState.goal = $(this).val(); renderGPA(); })
                  .on("change", gpaChanged);
    $("#gpa-all-a").on("click", function () {
        gpaEntries().forEach(function (e) { if (!gpaState.g[e.key]) { gpaState.g[e.key] = "A"; } });
        gpaChanged(); notify("Filled the blanks with A.");
    });
    $("#gpa-clear").on("click", function () {
        gpaState.g = {}; gpaState.w = {}; gpaChanged(); notify("Grades cleared. Undo to get them back.");
    });
});
