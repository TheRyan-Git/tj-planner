// Tap-to-move: works on phones (no drag and drop) and with a mouse.
// Tap a catalog course or a placed course to select it, then tap a highlighted box to place it.

var tapSelection = null; // {course, $el (placed course element or null)}

function canPlace($box, course, $moving) {
    if (!$box.hasClass("grid__box") || $box.hasClass("filled")) {
        return false;
    }
    if (!boxTypeAllowed(course, boxType($box)) || $box.children("#lab_placeholder").length) {
        return false;
    }
    var contents = $box.children(".course").not("#lab_placeholder");
    if ($moving) {
        contents = contents.not($moving);
    }
    if (boxType($box) === 1) {
        return summerRule($box, course, contents) === "";
    }
    if (boxType($box) === 3) {   // skip tests: several tests can go in one box
        return contents.length < 6 && !contents.filter("[data-course-id='" + course.id + "']").length;
    }
    if (contents.length === 0) {
        return true;
    }
    return contents.length === 1 && contents.hasClass("course--semester") && course.semester;
}

// Scroll the course list to a course, highlight it and open its description
function revealInCatalog(id, openDescription) {
    var entry = document.getElementById("entry-" + id);
    var box = document.getElementById("catalog");
    if (!entry || !box) {
        return null;
    }
    if (entry.style.display === "none") {
        clearFilter();
    }
    $(".catalog-match").removeClass("catalog-match");
    $(entry).addClass("catalog-match");
    if (openDescription) {
        $("#desc-" + id).collapse("show");
    }
    box.scrollTop += entry.getBoundingClientRect().top - box.getBoundingClientRect().top - 8;
    return entry;
}

// Short message in the bottom bar; with undoable=true it offers Undo
var notifyTimer;
function notify(message, undoable) {
    if (tapSelection) {
        tapClear();
    }
    clearTimeout(notifyTimer);
    $("#tap-text").text(message).removeClass("tap-problem");
    $("#tap-remove, #tap-details, #tap-alts").hide();
    $("#tap-undo").toggle(!!undoable);
    $("#tap-cancel").text("OK");
    $("#tap-bar").addClass("show");
    if (typeof announce === "function") {
        announce(message + (undoable ? " Press Control Z to undo." : ""));
    }
    notifyTimer = setTimeout(function () {
        if (!tapSelection) {
            $("#tap-bar").removeClass("show");
        }
    }, 4000);
}

function tapSelect(course, $el, $highlight, opts) {
    clearTimeout(notifyTimer);
    tapClear();
    $("#tap-undo").hide();
    $("#tap-details").show();
    $("#tap-alts").hide();
    $("#tap-cancel").text("Cancel");
    tapSelection = {course: course, $el: $el};
    $highlight.addClass("tap-selected");
    var targets = 0, swaps = 0;
    $("#grid td.grid__box").each(function () {
        var $box = $(this);
        if ($el && $box.is($el.parent())) {
            return;
        }
        if (canPlace($box, course, $el)) {
            $box.addClass("tap-target");
            targets++;
        } else {
            $box.children(".course").not("#lab_placeholder").not($el || $()).each(function () {
                if (!swapReason($el, course, $(this))) { $(this).addClass("tap-swap"); swaps++; }
            });
        }
    });
    var why = $el ? $el.attr("data-why") : "";
    var problem = $el && $el.attr("data-status") && $el.attr("data-status") !== "OK";
    var msg = course.short_name + (problem ? ": " + why : ".");
    var verb = $el ? "swap" : "replace";
    if (targets) {
        msg += " Tap a highlighted box to " + ($el ? "move it" : "add it") + (swaps ? ", or a dashed course to " + verb + "." : ".");
    } else if (swaps) {
        msg += " Tap a dashed course to " + verb + " it.";
    } else if (!$el) {
        msg += " No open box. Remove a course first, or show the summer/online rows.";
    }
    $("#tap-text").text(msg).toggleClass("tap-problem", !!problem);
    if (typeof announce === "function") {
        announce(msg + ($el ? " Press Delete to remove." : ""));
    }
    $("#tap-remove").toggle(!!$el);
    var alts = alternativesFor(course, $el ? yearOfBox($el.parent()) : null);
    tapSelection.alts = alts;
    $("#tap-alts").toggle(alts.count > 0).text("Alternatives (" + alts.count + ")");
    $("#tap-bar").addClass("show");
    // Desktop: the course list is beside the grid, so show this course's description there
    if ($el && !window.matchMedia("(max-width: 991.98px)").matches) {
        revealInCatalog(course.id, true);
    }
    if ($el === null && !(opts && opts.noScroll) && window.matchMedia("(max-width: 991.98px)").matches) {
        document.getElementById("grid").scrollIntoView({behavior: "smooth", block: "start"});
    }
}

function tapClear() {
    $(".tap-swap").removeClass("tap-swap");
    tapSelection = null;
    $("#tap-text").removeClass("tap-problem");
    $(".catalog-match").removeClass("catalog-match");
    $(".tap-selected").removeClass("tap-selected");
    $(".tap-target").removeClass("tap-target");
    $("#tap-bar").removeClass("show");
}

function boxLabel($box) {
    var id = $box.attr("id").split("-");   // cell-<row>-<col>
    var year = ["Freshman", "Sophomore", "Junior", "Senior"][parseInt(id[2]) - 1];
    var row = id[1] === "s" ? "summer" : id[1] === "o" ? "online" : "period " + id[1];
    return year + ", " + row;
}

function tapRemove() {
    if (tapSelection && tapSelection.$el) {
        var name = tapSelection.course.short_name;
        var $box = tapSelection.$el.parent();
        tapSelection.$el.remove();
        tapClear();
        onUpdate();
        notify(name + " removed.", true);
        $box.trigger("focus");
    }
}

// Plain-language reason a course can't go in a box
function whyNotHere($box, course) {
    var type = boxType($box);
    if (type === 1 && !course.summer) {
        return course.short_name + " can't be taken over the summer. Summer is for Health & PE, EPF, CS (rising 10th/11th), Geometry HN and world languages.";
    }
    if (type === 3 && !course.testable) {
        return "Skip tests are for Foundations of CS (CS Readiness Assessment) and world language levels 1-3 (Credit by Exam). Use \"+ Language exam\" for other languages.";
    }
    if (type === 2 && !(course.online || course.online_only)) {
        return "The online row is only for Online Campus courses.";
    }
    if (type === 0 && course.online_only) {
        return course.short_name + " is an Online Campus course. Put it in the online row (Show/hide online).";
    }
    var sr = summerRule($box, course, $box.children(".course"));
    if (sr) {
        return sr;
    }
    if ($box.hasClass("filled") || $box.children("#lab_placeholder").length) {
        return "That period is your senior research lab.";
    }
    if ($box.children(".course").length) {
        return "That box is full. Remove what's there first, or pick a highlighted box.";
    }
    return "";
}

// Show a reason but keep the current selection so you can tap another box
function notifyKeep(sel, message) {
    $("#tap-text").text(message).addClass("tap-problem");
    if (typeof announce === "function") { announce(message); }
}

function tapSwap(newCourse) {
    var sel = tapSelection;
    var $box = sel.$el.parent();
    if (!canPlace($box, newCourse, sel.$el)) {
        notify(newCourse.short_name + " doesn't fit in that box (year vs. semester). Try an open box.");
        return;
    }
    var $new = createCourseDraggable(newCourse);
    sel.$el.replaceWith($new);
    tapClear();
    clearFilter();
    onUpdate();
    $new.trigger("focus");
    notify("Swapped " + sel.course.short_name + " for " + newCourse.short_name + ".", true);
}

// ---------------------------------------------------------------- swapping
// $moving: the placed course being moved (or null for a course from the list).
// $target: a placed course. Grid course <-> grid course trade places; a course from the
// list replaces the target. Returns "" when done, or the reason it can't happen.
function swapReason($moving, course, $target) {
    var $b = $target.parent();
    var target = courses[$target.attr("data-course-id")];
    if (!$b.is("td.grid__box") || $target.is("#lab_placeholder")) { return "That spot can't be swapped."; }
    if ($moving && $moving.parent().is($b)) { return "They're already in the same box."; }
    if (!canPlace($b, course, $target)) {
        return "Can't swap: " + course.short_name + " can't go in " + target.short_name + "'s spot. " + (whyNotHere($b, course) || "Year-long and semester courses don't trade evenly.");
    }
    if ($moving && !canPlace($moving.parent(), target, $moving)) {
        return "Can't swap: " + target.short_name + " can't go in " + course.short_name + "'s spot. " + (whyNotHere($moving.parent(), target) || "Year-long and semester courses don't trade evenly.");
    }
    return "";
}
function doSwap($moving, course, $target) {
    var why = swapReason($moving, course, $target);
    if (why) { notify(why); return false; }
    var target = courses[$target.attr("data-course-id")];
    if ($moving) {
        var $mark = $("<span>");
        $moving.before($mark);
        $target.before($moving);
        $mark.replaceWith($target);
        notify("Swapped " + course.short_name + " and " + target.short_name + ".", true);
    } else {
        $moving = createCourseDraggable(course);
        $target.replaceWith($moving);
        notify("Replaced " + target.short_name + " with " + course.short_name + ".", true);
    }
    tapClear();
    onUpdate();
    $moving.trigger("focus");
    return true;
}

function tapPlace($box) {
    var sel = tapSelection;
    if (!sel || !canPlace($box, sel.course, sel.$el)) {
        $box.addClass("tap-no");
        setTimeout(function () { $box.removeClass("tap-no"); }, 400);
        if (sel) {
            var why = whyNotHere($box, sel.course);
            if (why) { notifyKeep(sel, why); }
        }
        return;
    }
    var $placed = sel.$el;
    if ($placed) {
        $box.append($placed);
    } else {
        $placed = createCourseDraggable(sel.course);
        $box.append($placed);
    }
    tapClear();
    onUpdate();
    if (typeof announce === "function") {
        announce(sel.course.short_name + " placed in " + boxLabel($box) + ". " + ($placed.attr("data-why") || ""));
    }
    $placed.trigger("focus");
    notify(sel.course.short_name + (sel.$el ? " moved." : " added."), true);
}

$(function () {
    // Catalog entry: select it (ignore the description toggle and icons)
    $("#catalog").on("click", ".catalog__entry", function (e) {
        if ($(e.target).closest("a, abbr, .catalog__entry__description").length) {
            return;
        }
        var $entry = $(this);
        if (tapSelection && tapSelection.swap && tapSelection.$el) {
            tapSwap(courses[$entry.attr("data-course-id")]);
            return;
        }
        if ($entry.hasClass("tap-selected")) {
            tapClear();
            return;
        }
        tapSelect(courses[$entry.attr("data-course-id")], null, $entry);
    });

    // Grid: tap a box to place, or a placed course to select it
    $("#grid").on("click", "td.grid__box, .course", function (e) {
        e.stopPropagation();
        var $course = $(e.target).closest(".course").not("#lab_placeholder");
        var $box = $(e.target).closest("td.grid__box");
        if ($course.length && $(e.target).closest(".course__status").length && !tapSelection) {
            return; // red X opens its prerequisite filter
        }
        if (tapSelection) {
            if ($course.length && $course.hasClass("tap-selected")) {
                tapClear();
                return;
            }
            if ($box.hasClass("tap-target") || !$course.length) {
                tapPlace($box);
                return;
            }
            // Tapped a dashed course: swap (or replace, for a course from the list).
            // Any other course just becomes the new selection.
            if (!tapSelection.swap && $course.hasClass("tap-swap")) {
                doSwap(tapSelection.$el, tapSelection.course, $course);
                return;
            }
        }
        if ($course.length) {
            tapSelect(courses[$course.attr("data-course-id")], $course, $course);
        }
    });

    // Keep the bar above the phone's browser toolbar / keyboard (iOS Safari shrinks the
    // visible area without changing the layout height)
    if (window.visualViewport) {
        var placeBar = function () {
            var vv = window.visualViewport;
            var hidden = window.innerHeight - vv.height - vv.offsetTop;
            document.getElementById("tap-bar").style.bottom = (12 + Math.max(0, hidden)) + "px";
        };
        window.visualViewport.addEventListener("resize", placeBar);
        window.visualViewport.addEventListener("scroll", placeBar);
        placeBar();
    }

    // Any tap on the grid or course list dismisses a plain message
    $(document).on("pointerdown", "#grid, #catalog", function () {
        if (!tapSelection) {
            clearTimeout(notifyTimer);
            $("#tap-bar").removeClass("show");
        }
    });
    $("#tap-cancel").on("click", function () {
        tapClear();
        $("#tap-bar").removeClass("show");
    });
    // Alternatives: list courses that fill the same requirement; for a placed course,
    // tapping one of them swaps it into the same box
    $("#tap-alts").on("click", function () {
        if (!tapSelection) { return; }
        filter(tapSelection.alts.cond, tapSelection.alts.label);
        if (tapSelection.$el) {
            tapSelection.swap = true;
            $("#tap-text").text("Tap a course in the list to swap it in for " + tapSelection.course.short_name + ".").removeClass("tap-problem");
            $(".tap-target").removeClass("tap-target");
        }
        if (window.matchMedia("(max-width: 991.98px)").matches) {
            document.getElementById("catalog").scrollIntoView({behavior: "smooth", block: "start"});
        }
    });
    $("#tap-undo").on("click", function () {
        undo();
        $("#tap-bar").removeClass("show");
    });
    // Details: jump to the course's entry in the course list with its description open
    $("#tap-details").on("click", function () {
        if (!tapSelection) { return; }
        var entry = revealInCatalog(tapSelection.course.id, true);
        if (entry) {
            entry.scrollIntoView({behavior: "smooth", block: "center"});
            entry.focus({preventScroll: true});
        }
    });
    $(document).on("keydown", function (e) {
        if ((e.ctrlKey || e.metaKey) && !e.shiftKey && e.key.toLowerCase() === "z" &&
            !$(e.target).is("input, textarea")) {
            e.preventDefault();
            undo();
        }
    });
    $("#tap-remove").on("click", tapRemove);
    $(document).on("keydown", function (e) {
        if (e.key === "Escape" && tapSelection) {
            tapClear();
            if (typeof announce === "function") { announce("Cancelled."); }
        }
        // Keyboard: Enter/Space acts like a tap on courses and boxes; Delete removes a placed course
        var $t = $(e.target);
        if ((e.key === "Enter" || e.key === " ") && $t.is(".catalog__entry, #grid .course, #grid td.grid__box, #lab_placeholder")) {
            e.preventDefault();
            $t.trigger("click");
        }
        if ((e.key === "Delete" || e.key === "Backspace") && $t.is("#grid .course:not(#lab_placeholder)")) {
            e.preventDefault();
            tapSelect(courses[$t.attr("data-course-id")], $t, $t);
            tapRemove();
        }
    });
    // A drag-and-drop or a reload of the grid cancels any tap selection
    $(document).on("dragstart", tapClear);
});
