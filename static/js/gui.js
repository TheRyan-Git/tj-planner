function onUpdate() {
    grad = {
        "math": 0,
        "history": 0,
        "lang": 0,
        "pe": 0,
        "econ": 0,
        "calc": 0,
        "physics": 0,
        "sci4": 0,
        "cs": 0
    }

    var ms_courses = new Set();

    // Add things from previous years
    let math_courses = parseInt($("#ms-math").val()); // number of MATHS courses finished before TJ
    for (var i = 0; i<math_courses; i++) {
        ms_courses.add(MATHS[i]+"");
    }
    let language = $("#ms-lang").val();
    if (language !== "none") {
        $("#ms-lang-level").prop("disabled", false);
        var level = parseInt($("#ms-lang-level").val());
        for(var i = 0; i<level; i++){
            ms_courses.add(LANGUAGE[language][i]+"");
        }
    }
    else{
        $("#ms-lang-level").prop("disabled", true);
        $("#ms-lang-level").val("0");
    }
    if ($("#ms-epf-yes").is(":checked")) {
        ms_courses.add(SELF_EPF);
    }

    var current_courses = readCourses();

    // Check all the boxes
    var status = validate(current_courses, ms_courses);

    // Now display it
    showStatus(status.validity, current_courses);
    showGradState(status.grad);
    showLabStats(status.labs);

    // Sort the labs
    sortLabs()

    // Accessible names for grid boxes
    if (typeof labelGrid === "function") {
        labelGrid();
    }
    if (typeof afterUpdate === "function") {
        afterUpdate();
    }

    // Update the save thing
    saveToBox();
    exportSummary();
    autosave();
}

function boxHasRoom($box, course) {
    var contents = $box.children(".course");
    if (boxType($box) === 3) {
        return contents.length < 6 && !contents.filter("[data-course-id='" + course.id + "']").length;
    }
    if ($box.children("#lab_placeholder").length) {
        return false;
    }
    if (boxType($box) === 1) {
        return summerRule($box, course, contents) === "";
    }
    if (contents.length === 0) {
        return true;
    }
    return contents.length === 1 && contents.hasClass("course--semester") && course.semester;
}

function readCourses() {
    var result = [];
    for(var i = 0; i<4; i++){
        var column = [];
        for(var j = 0; j<10; j++){
            column.push(readBox($("#" + getBoxId(j, i+1))));
        }
        result.push(column);
    }
    return result;
}

function setCourses(course_list) {
    for(var i = 0; i<4; i++){
        for(var j = 0; j<10; j++){
            let contents = course_list[i][j] || [];
            let $box = $("#" + getBoxId(j, i+1));
            $box.find(".course").not("#lab_placeholder").remove();
            if ($box.hasClass("filled")) {
                continue;   // covered by Research Practicum
            }
            for(var k = 0; k<contents.length; k++) {
                let course = courses[contents[k]];
                // Skip codes that are no longer offered, and anything that wouldn't fit
                // (old or hand-edited saves can have 3 courses in a box, etc.)
                if (course && boxTypeAllowed(course, boxType($box)) && boxHasRoom($box, course)) {
                    $box.append(createCourseDraggable(course));
                }
            }
        }
    }
}

function readBox($box) {
    var result = [];
    $box.find(".course").each(function(){
        let id = $(this).attr("data-course-id");
        if(id){
            result.push(id);
        }
    });
    return result;
}

function showStatus(validity, current_courses) {
    var location = {
        year: 0,
        index: 0
    };
    for(location.year = 0; location.year<4; location.year++){
        updateBox($("#" + getBoxId("s", location.year+1)), current_courses[location.year][0], validity[location.year][0], location);
        for(location.index = 1; location.index<10; location.index++){
            updateBox($("#" + getBoxId(location.index, location.year+1)), current_courses[location.year][location.index], validity[location.year][location.index], location);
        }
    }
}

function updateBox($box, box_courses, results, location) {
    var to_update = $box.find(".course").not("#lab_placeholder");
    for(var i = 0; i<to_update.length; i++){
        if (box_courses[i] && results[i]) {
            updateCourse(to_update[i].id, box_courses[i], results[i], location);
        }
    }
}

function courseNameOf(id) {
    return courses[id] ? courses[id].short_name : id;
}

// Short reason shown inside the box + full reason for tooltips, screen readers and the tap bar.
function explainUnmet(course, result) {
    var coreqs = new Set();
    (course.prereqs || []).forEach(function (group) {
        group.forEach(function (tok) {
            if (tok.startsWith(COREQ_PREFIX)) { coreqs.add(tok.substring(COREQ_PREFIX.length)); }
        });
    });
    if (course.id === CHEMISTRY && !coreqs.size && result.length && PRECALC_OR_HIGHER.indexOf(result[0][0]) !== -1) {
        return {short: "9th grade needs AP Precalc+", full: "Chemistry in 9th grade needs AP Precalculus or higher the same year."};
    }
    var names = result.map(function (group) {
        return group.map(courseNameOf).join(" + ");
    });
    var sameYear = result.every(function (group) {
        return group.every(function (id) { return coreqs.has(id); });
    });
    var when = sameYear ? " the same year or earlier." : " first.";
    var full = names.length > 1 ? "Needs one of these" + when.replace(".", ":") + " " + names.join(", ") + "."
                                : "Needs " + names[0] + when;
    var more = names.length > 1 ? " or " + (names.length - 1) + " other" + (names.length > 2 ? "s" : "") : "";
    return {short: "Needs " + names[0] + more, full: full};
}

function updateCourse(id, course_id, result, location) {
    course = courses[course_id];
    if (location.index === 9) {   // skip tests row
        if (course.testable === "placement") {
            updateStatus(id, ICONS.TEST, "Passed the CS Readiness Assessment: counts as done for prerequisites, but gives no CS credit.");
        } else {
            updateStatus(id, ICONS.TEST, "Earned by FCPS World Languages Credit by Exam: counts as credit.");
        }
        return;
    }
    if (result.length === 0) {
        if (!course.availability[location.year]) {
            var grades = course.grades.join(", ");
            updateStatus(id, ICONS.CONDITIONAL, `Usually taken in grade ${grades}, not ${location.year+9}th. Allowed, though.`, null,
                         `Usually grade ${grades}`);
        } else {
            updateStatus(id, ICONS.SUCCESS, "Prerequisites are met.");
        }
    } else if (course.skiptest) {
        updateStatus(id, ICONS.TEST, "This course can be taken if you pass the skip test.");
    } else if (course.approval) {
        updateStatus(id, ICONS.APPROVE, "This course can be taken with teacher approval.");
    } else {
        let set = new Set();
        for (var i in result) {
            for (var j in result[i]) {
                set.add(result[i][j]);
            }
        }
        var why = explainUnmet(course, result);
        updateStatus(id, ICONS.FAILURE, why.full + "\nTap the \u2715 to list them.", reqFilter(set), why.short);
    }
}

function updateStatus(target_id, icon, text, clickFilter = null, why = "") {
    var $course = $("#" + target_id);
    var $span = $course.find("span.course__status");
    var name = $course.attr("data-course-name");
    // Icon shape + a word, so status isn't shown by color alone
    $span.html("<abbr title=\"" + text + "\" style=\"color:" + icon[1] + ";\"><i class=\"" + icon[0] + "\" aria-hidden=\"true\"></i></abbr>" +
               "<span class=\"status-word\">" + icon[2] + "</span>");
    $course.find(".course__why").remove();
    if (why) {
        $course.append($("<span>", {"class": "course__why", text: why}));
    }
    $course.attr({"data-status": icon[2], "data-why": text.split("\n")[0],
                  "aria-label": name + ". " + icon[2] + ". " + text.split("\n")[0]});
    $span.off("click");   // was re-bound on every update, firing the filter many times
    if (clickFilter) {
        $span.attr({role: "button", tabindex: "0", "aria-label": "Show prerequisites for " + name});
        $span.on("click keydown", function (e) {
            if (e.type === "keydown" && e.key !== "Enter" && e.key !== " ") { return; }
            e.preventDefault();
            e.stopPropagation();
            filter(clickFilter, "Prerequisites for " + name);
            if (window.matchMedia("(max-width: 991.98px)").matches) {
                document.getElementById("catalog").scrollIntoView({behavior: "smooth", block: "start"});
            }
        });
    } else {
        $span.removeAttr("role tabindex aria-label");
    }
}

function treeToString(x) {
    if (x.length == 0) {
        return "None";
    }

    result = [];
    for (i in x) {
        for (j in x[i]) {
            result.push(" - " + getCourseNameString(courses[x[i][j]]));
        }
        if (i < x.length - 1) {
            result.push("or");
        }
    }

    return result.join("\n");
}

function showLabStats(labs) {
    for (var lab_id in labs) {
        var entry = $("#labs__"+lab_id);
        var status = entry.find(".labs__status");
        switch(labs[lab_id]) {
            case 2:
                entry.removeClass("table-success table-default");
                entry.addClass("table-primary");
                status.text("Recommended");
                break;
            case 1:
                entry.removeClass("table-primary table-default");
                entry.addClass("table-success");
                status.text("Qualified");
                break;
            case 0:
                entry.removeClass("table-primary table-success");
                entry.addClass("table-default");
                status.text("Unqualified");
                break;
        }
    }
    labStatus = labs;
    if (typeof renderLab === "function") { renderLab(); }
}