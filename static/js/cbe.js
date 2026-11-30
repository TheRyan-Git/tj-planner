// "+ Language Credit by Exam": adds levels 1..n of a language to a year's Skip tests box.

function cbeCode(lang, level) {
    var slug = lang.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 8);
    return "CBE" + slug + level;
}

function addCreditByExam(lang, credits, year) {
    var plan = readCourses();
    var box = plan[year][9] = plan[year][9] || [];
    var added = 0;
    for (var lvl = 1; lvl <= credits; lvl++) {
        var id = cbeCode(lang, lvl);
        if (!courses[id] || box.indexOf(id) !== -1) { continue; }
        if (box.length >= 6) { notify("That Skip tests box is full (6 max)."); break; }
        box.push(id);
        added++;
    }
    if (!added) { return; }
    if (!$("#row--skip").hasClass("show")) { $("#row--skip").collapse("show"); }
    setCourses(plan);
    onUpdate();
    notify("Added " + lang + " " + (credits > 1 ? "1-" + credits : "1") + " (Credit by Exam).");
}

$(function () {
    $("#cbe-add").on("click", function () {
        addCreditByExam($("#cbe-lang").val(), parseInt($("#cbe-credits").val()), parseInt($("#cbe-year").val()));
        $("#cbeModal").modal("hide");
    });
});
