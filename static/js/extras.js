// Quality-of-life features: clickable prerequisites, clickable requirements,
// credits per year, and share links.

// Courses that count toward each graduation requirement box
var REQ_FILTERS = {
    math: function (c) { return hasTag(c, "math"); },
    calc: function (c) { return hasTag(c, "calc"); },
    history: function (c) { return hasTag(c, "ss4"); },
    lang: function (c) { return !!c.lang && !hasTag(c, "pre"); },
    pe: function (c) { return c.equivalent === PE_9 || c.equivalent === PE_10; },
    econ: function (c) { return hasTag(c, "epf"); },
    physics: function (c) { return hasTag(c, "phys"); },
    sci4: function (c) { return (hasTag(c, "star") && c.category === "Science") || hasTag(c, "phys") || hasTag(c, "physhn"); },
    cs: function (c) { return c.category === "Computer Science" && (c.availability[0] || c.availability[1]); }
};

function onSmallScreen() {
    return window.matchMedia("(max-width: 991.98px)").matches;
}

// Runs after every change to the grid (called from onUpdate)
function afterUpdate() {
    if (typeof renderGPA === "function") { renderGPA(); }
    var grid = readCourses();
    var planned = new Set();
    ["freshman", "sophomore", "junior", "senior"].forEach(function (name, year) {
        var credits = 0;
        for (var box = 0; box < 10; box++) {
            grid[year][box].forEach(function (id) {
                planned.add(id);
                if (box >= 1 && box <= 7) {
                    credits += courses[id].semester ? 0.5 : 1;
                }
            });
        }
        if (year === 3) {
            credits += 1 + $("#grid td.grid__box.filled").length;   // research lab (+2 for Research Practicum)
        }
        $("#credits-" + name).text(credits + "/7")
            .toggleClass("full", credits === 7)
            .attr("aria-label", credits + " of 7 credits");
    });
    // A check mark on prerequisite buttons for courses already in your plan
    $(".prereq-pick").each(function () {
        $(this).toggleClass("planned", planned.has($(this).attr("data-pick")));
    });
}

// Share: the whole schedule goes into the link (nothing is uploaded anywhere)
function encodePlan(str) {
    return btoa(unescape(encodeURIComponent(str))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function decodePlan(code) {
    var b64 = code.replace(/-/g, "+").replace(/_/g, "/");
    return decodeURIComponent(escape(atob(b64)));
}

function sharePlan() {
    var url = location.origin + location.pathname + "#plan=" + encodePlan(getPublicString());
    var text = "Here's my TJ 4-year plan:";
    if (navigator.share && onSmallScreen()) {
        navigator.share({title: "TJ Four Year Planner", text: text, url: url}).catch(function () {});
        return;
    }
    navigator.clipboard.writeText(url).then(function () {
        notify("Link copied. Paste it anywhere to share your schedule.");
    }, function () {
        window.prompt("Copy this link:", url);
    });
}

// Called once the page has loaded: open a shared schedule if the link has one
function openSharedPlan() {
    var match = location.hash.match(/^#plan=([A-Za-z0-9_-]+)$/);
    if (!match) {
        return;
    }
    history.replaceState(null, "", location.pathname + location.search);
    try {
        loadString(decodePlan(match[1]));
        notify("Opened a shared schedule. Undo to go back to yours.", true);
    } catch (e) {
        notify("That share link didn't work. It may have been cut off.");
    }
}

$(function () {
    // Tap a prerequisite (in a course or lab description) to pick that course up
    $(document).on("click", ".prereq-pick", function (e) {
        e.preventDefault();
        e.stopPropagation();
        var id = $(this).attr("data-pick");
        if (!courses[id]) {
            return;
        }
        tapSelect(courses[id], null, $("#entry-" + id).add(this), {noScroll: true});
        var entry = revealInCatalog(id, true);
        if (entry && onSmallScreen()) {
            entry.scrollIntoView({behavior: "smooth", block: "start"});
        }
    });

    // Tap a graduation requirement to list the courses that count for it
    $(".grad-requirement").on("click keydown", function (e) {
        if (e.type === "keydown" && e.key !== "Enter" && e.key !== " ") {
            return;
        }
        e.preventDefault();
        var key = $(this).attr("data-req");
        var label = $.trim($(this).text()).replace(/:.*/, "");
        if (REQ_FILTERS[key]) {
            filter(REQ_FILTERS[key], "Counts for " + label);
            if (onSmallScreen()) {
                document.getElementById("catalog").scrollIntoView({behavior: "smooth", block: "start"});
            }
        }
    });
});

// ---------------------------------------------------------------- alternatives
// Which requirement a course fills, in priority order. Alternatives are other courses that
// fill the same one (and, for a placed course, are offered in that grade).
var ROLE_ORDER = [
    ["eng", "English"], ["wh2", "World History 2"], ["ush", "US History"], ["gov", "Government"],
    ["bio", "Biology"], ["chem", "Chemistry"], ["phys", "physics requirement"], ["calc", "AP Calculus"],
    ["epf", "EPF"], ["dt", "Design & Technology"], ["ss4", "4th social studies"]
];

function alternativesFor(course, year) {
    var role = null, label = "";
    for (var i = 0; i < ROLE_ORDER.length; i++) {
        if (hasTag(course, ROLE_ORDER[i][0])) {
            role = (function (tag) { return function (c) { return hasTag(c, tag); }; })(ROLE_ORDER[i][0]);
            label = ROLE_ORDER[i][1];
            break;
        }
    }
    if (!role && course.lang) {
        role = function (c) { return c.lang === course.lang && (c.short_name.match(/\d|AP|Careers/) || [])[0] && langLevelOf(c) === langLevelOf(course); };
        label = course.lang + " at this level";
    }
    if (!role && hasTag(course, "star") && course.category === "Science") {
        role = function (c) { return hasTag(c, "star") && c.category === "Science"; };
        label = "4th (*) science";
    }
    if (!role && hasTag(course, "math")) {
        role = function (c) { return hasTag(c, "math"); };
        label = "math";
    }
    if (!role && course.category === "Computer Science") {
        role = function (c) { return c.category === "Computer Science"; };
        label = "computer science";
    }
    if (!role) {
        role = function (c) { return c.category === course.category; };
        label = course.category + " elective";
    }
    var cond = function (c) {
        return c.id !== course.id && !c.hidden && role(c) && (year == null || c.availability[year]);
    };
    var count = Object.keys(courses).filter(function (id) { return cond(courses[id]); }).length;
    var grade = year == null ? "" : " in " + (year + 9) + "th";
    return {cond: cond, count: count, label: "Other " + label + " options" + grade};
}

function langLevelOf(c) {
    var m = c.short_name.match(/(\d)/);
    if (/^AP /.test(c.short_name)) { return 6; }
    if (/Careers/.test(c.short_name)) { return 4; }
    return m ? parseInt(m[1]) : 0;
}

function yearOfBox($box) {
    var id = ($box.attr("id") || "").split("-");
    return id.length === 3 ? parseInt(id[2]) - 1 : null;
}

// ---------------------------------------------------------------- senior research lab choice
var chosenLab = null;
var labStatus = {};
var LAB_WORDS = {2: ["Recommended", "fas fa-check-circle", "#18794e"],
                 1: ["Qualified", "fas fa-check-circle", "#18794e"],
                 0: ["Not qualified yet", "fas fa-times-circle", "#c62828"]};

function renderLab() {
    var $ph = $("#lab_placeholder");
    if ($ph.hasClass("mentorship")) {
        $ph.empty().append($("<span>", {"class": "lab-title", text: "Research Practicum"}))
            .append($("<span>", {"class": "lab-choice", text: "Mentorship program"}))
            .attr("aria-label", "Research Practicum (mentorship program)");
        $(".lab-choose").removeClass("btn-primary").addClass("btn-outline-primary").text("Choose").attr("aria-pressed", false);
        $(".labs__row").removeClass("lab-chosen");
        return;
    }
    var base = "Senior Research Lab";
    $ph.empty().append($("<span>", {"class": "lab-title", text: base}));
    if (chosenLab && labs[chosenLab]) {
        var st = LAB_WORDS[labStatus[chosenLab] == null ? 1 : labStatus[chosenLab]];
        $ph.append($("<span>", {"class": "lab-choice"})
            .append($("<i>", {"class": st[1], style: "color:" + st[2], "aria-hidden": "true"}))
            .append(" " + labs[chosenLab].short_name)
            .append($("<span>", {"class": "lab-choice-status", text: st[0]})));
        $ph.attr("aria-label", base + ": " + labs[chosenLab].short_name + ", " + st[0]);
    } else {
        $ph.append($("<span>", {"class": "lab-choice lab-choice--empty", text: "Tap to choose a lab"}));
        $ph.attr("aria-label", base + ": no lab chosen. Choose one in the Senior labs list.");
    }
    $(".lab-choose").each(function () {
        var mine = $(this).attr("data-lab") === chosenLab;
        $(this).toggleClass("btn-primary", mine).toggleClass("btn-outline-primary", !mine)
            .text(mine ? "Chosen \u2713" : "Choose").attr("aria-pressed", mine);
        $("#labs__" + $(this).attr("data-lab")).toggleClass("lab-chosen", mine);
    });
}

$(function () {
    $(document).on("click", ".lab-choose", function (e) {
        e.stopPropagation();
        var id = $(this).attr("data-lab");
        chosenLab = (chosenLab === id) ? null : id;
        if (chosenLab && $("#mentorshipCheck").is(":checked")) {
            $("#mentorshipCheck").prop("checked", false);
            setMentorship(false);
        }
        onUpdate();
        notify(chosenLab ? labs[id].short_name + " set as your senior lab." : "Lab choice cleared.", true);
        if (onSmallScreen() && chosenLab) {
            document.getElementById("grid").scrollIntoView({behavior: "smooth", block: "end"});
        }
    });
    // Tap the lab box in the grid to go to the lab list
    $("#grid").on("click", "#lab_placeholder", function (e) {
        e.stopPropagation();
        var list = document.getElementById("lab-list");
        if (onSmallScreen()) {
            list.scrollIntoView({behavior: "smooth", block: "start"});
        }
        $("#lab-list").addClass("flash");
        setTimeout(function () { $("#lab-list").removeClass("flash"); }, 900);
        notify("Pick a lab in the Senior labs list.");
    });
});

// ---------------------------------------------------------------- keep the grid on one screen
// Summer / Online / Skip tests rows are short; when they open, the 7 period rows shrink to
// make room so the grid keeps the same total height (desktop). On short screens the cells
// keep a minimum height and the page scrolls instead of squeezing courses.
var EXTRA_ROW_PCT = 6;
function sizeGridRows() {
    var open = $("#row--summer.show, #row--online.show, #row--skip.show, #row--summer.collapsing, #row--online.collapsing, #row--skip.collapsing")
        .filter(function () { return !$(this).hasClass("closing"); }).length;
    var mainPct = (88 - EXTRA_ROW_PCT * open) / 7;
    var $main = $("#grid tr.grid__row:not(.collapse) > td.grid__box");
    var $extra = $("#row--summer > td, #row--online > td, #row--skip > td");
    var room = $("#grid").parent().height() - 54;
    var MIN_PERIOD = 58;   // px: enough for a two-line course name
    if (window.innerWidth >= 992 && room * mainPct / 100 < MIN_PERIOD) {
        // Screen too short: keep rows readable and let the page scroll.
        $("#grid").css("height", "auto");
        $main.css("height", MIN_PERIOD + "px");
        $extra.css("height", "36px");
    } else {
        $("#grid").css("height", "calc(100% - 54px)");
        $main.css("height", mainPct + "%");
        $extra.css("height", EXTRA_ROW_PCT + "%");
    }
}
$(window).on("resize", function () { clearTimeout(window.__sizeT); window.__sizeT = setTimeout(sizeGridRows, 100); });
$(function () {
    $("#row--summer, #row--online, #row--skip")
        .on("show.bs.collapse", function () { $(this).removeClass("closing"); setTimeout(sizeGridRows, 0); })
        .on("hide.bs.collapse", function () { $(this).addClass("closing"); setTimeout(sizeGridRows, 0); })
        .on("shown.bs.collapse hidden.bs.collapse", function () { $(this).removeClass("closing"); sizeGridRows(); });
    sizeGridRows();
});
