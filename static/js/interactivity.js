function allowDrop(event) {
    if (event.target.hasAttribute("ondrop") || $(event.target).parents("#catalog__sidebar")) {
        event.preventDefault();
    }
}

function dragStart(event) {
    event.dataTransfer.setData("text", event.target.id);
}

function drop(event) {
    event.preventDefault();

    var id = event.dataTransfer.getData("text");

    if (!validDrop(event)) {
        var $t = $(event.target).closest("td.grid__box");
        var dragged = courses[$("#" + id).attr("data-course-id")];
        // Dropped on a course (or a box with one course): swap, or replace if from the list
        var $onto = $(event.target).closest(".course").not("#lab_placeholder");
        var inBox = $t.children(".course").not("#lab_placeholder");
        if (!$onto.length && inBox.length === 1) { $onto = inBox; }
        var $moving = id.startsWith("c") ? $("#" + id) : null;
        if ($t.length && dragged && $onto.length && !$onto.is($moving || $()) && typeof doSwap === "function"
            && !swapReason($moving, dragged, $onto)) {
            doSwap($moving, dragged, $onto);
            return;
        }
        if ($t.length && dragged && typeof whyNotHere === "function") {
            var why = whyNotHere($t, dragged);
            if (why) { notify(why); }
        }
    }
    if (validDrop(event)) {
        if (id.startsWith("c")) {
            event.target.appendChild(document.getElementById(id));
        } else {
            $(event.target).append(createCourseDraggable(courses[$("#" + id).attr("data-course-id")]))
        }

        onUpdate();
    }
}

function toss(event) {
    var id = event.dataTransfer.getData("text");
    if (id.startsWith("c")) {
        event.preventDefault();

        $("#" + id).remove();

        onUpdate();
    }
}

function validDrop(event) {
    var target = $(event.target);
    var id = event.dataTransfer.getData("text");
    var course_dragged = courses[$("#" + id).attr("data-course-id")];
    if (!target.hasClass("grid__box")) {
        return false;
    } else {
        if(!boxTypeAllowed(course_dragged, boxType(target))) {
            return false;
        }
        if(target.hasClass("filled")) {
            return false;
        }
        if(target.children("#lab_placeholder").length) {
            return false;
        }
        contents = target.children(".course:not(#lab_placeholder)");
        if (boxType(target) === 1) {
            return summerRule(target, course_dragged, contents.not("#" + id)) === "";
        }
        if (boxType(target) === 3) {   // skip tests: several tests can go in one box
            return contents.length < 6 && !contents.filter("[data-course-id='" + course_dragged.id + "']").length;
        }
        if (contents.length === 0) {
            return true;
        } else if (contents.length == 1 && contents[0].getAttribute("class").includes("course--semester")) {
            if (id === "") {
                return true;
            } else if (id.startsWith("c")) {
                return $("#" + event.dataTransfer.getData("text")).attr("class").includes("course--semester");
            } else {
                return course_dragged.semester;
            }
        }
    }
}

function boxType(box) {
    if(box.hasClass("grid__box--summer")) {
        return 1;
    }
    if(box.hasClass("grid__box--online")) {
        return 2;
    }
    if(box.hasClass("grid__box--skip")) {
        return 3;
    }
    return 0;
}

// Summer rules (TJ class of 2030 FAQ): one summer course for credit, except Self-Directed
// EPF can go with one other; summer CS is only for rising 10th and 11th graders.
var SD_EPF = "6120SD";
function summerRule($box, course, contents) {
    if (boxType($box) !== 1) { return ""; }
    var col = parseInt(($box.attr("id") || "").split("-")[2]);
    if (course.category === "Computer Science" && col !== 2 && col !== 3) {
        return "Summer CS is only for rising 10th and 11th graders (the Sophomore or Junior summer).";
    }
    var others = contents.filter(function () { return $(this).attr("data-course-id") !== SD_EPF; });
    var hasSD = contents.length !== others.length;
    if (course.id === SD_EPF) {
        return (!hasSD && others.length <= 1) ? "" : "That summer is full.";
    }
    return others.length === 0 ? "" : "Only one summer course per summer (Self-Directed EPF can go with it).";
}

function boxTypeAllowed(course, type) {
    switch(type) {
        case 0:
            return !course.online_only
        case 1:
            return course.summer;
        case 2:
            return course.online || course.online_only;
        case 3:
            return !!course.testable;
    }
}
