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
    if (contents.length === 0) {
        return true;
    }
    return contents.length === 1 && contents.hasClass("course--semester") && course.semester;
}

function tapSelect(course, $el, $highlight) {
    tapClear();
    tapSelection = {course: course, $el: $el};
    $highlight.addClass("tap-selected");
    var targets = 0;
    $("#grid td.grid__box").each(function () {
        var $box = $(this);
        if ($el && $box.is($el.parent())) {
            return;
        }
        if (canPlace($box, course, $el)) {
            $box.addClass("tap-target");
            targets++;
        }
    });
    $("#tap-text").text(course.short_name + ": tap a highlighted box" + (targets ? "" : " (none free; show summer/online rows?)"));
    $("#tap-remove").toggle(!!$el);
    $("#tap-bar").addClass("show");
    if ($el === null && window.matchMedia("(max-width: 991.98px)").matches) {
        document.getElementById("grid").scrollIntoView({behavior: "smooth", block: "start"});
    }
}

function tapClear() {
    tapSelection = null;
    $(".tap-selected").removeClass("tap-selected");
    $(".tap-target").removeClass("tap-target");
    $("#tap-bar").removeClass("show");
}

function tapPlace($box) {
    var sel = tapSelection;
    if (!sel || !canPlace($box, sel.course, sel.$el)) {
        $box.addClass("tap-no");
        setTimeout(function () { $box.removeClass("tap-no"); }, 400);
        return;
    }
    if (sel.$el) {
        $box.append(sel.$el);
    } else {
        $box.append(createCourseDraggable(sel.course));
    }
    tapClear();
    onUpdate();
}

$(function () {
    // Catalog entry: select it (ignore the description toggle and icons)
    $("#catalog").on("click", ".catalog__entry", function (e) {
        if ($(e.target).closest("a, abbr, .catalog__entry__description").length) {
            return;
        }
        var $entry = $(this);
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
        }
        if ($course.length) {
            tapSelect(courses[$course.attr("data-course-id")], $course, $course);
        }
    });

    $("#tap-cancel").on("click", tapClear);
    $("#tap-remove").on("click", function () {
        if (tapSelection && tapSelection.$el) {
            tapSelection.$el.remove();
            tapClear();
            onUpdate();
        }
    });
    $(document).on("keydown", function (e) {
        if (e.key === "Escape") {
            tapClear();
        }
    });
    // A drag-and-drop or a reload of the grid cancels any tap selection
    $(document).on("dragstart", tapClear);
});
