// Accessibility: screen-reader announcements, keyboard access, and user display settings.

var A11Y_KEY = "a11y-settings";
var A11Y_OPTIONS = ["clickable", "words", "large", "contrast", "readable", "motion"];

// Polite live region: screen readers read these messages without interrupting.
function announce(message) {
    var $live = $("#sr-live");
    $live.text("");
    setTimeout(function () { $live.text(message); }, 50);
}

function a11yLoad() {
    try {
        return JSON.parse(localStorage.getItem(A11Y_KEY)) || {};
    } catch (e) {
        return {};
    }
}

function a11yApply(settings) {
    A11Y_OPTIONS.forEach(function (opt) {
        $("body").toggleClass("a11y-" + opt, !!settings[opt]);
        $("#a11y-" + opt).prop("checked", !!settings[opt]);
    });
    // Reduce motion: turn off jQuery/Bootstrap animations
    var reduce = !!settings.motion || window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    $.fx.off = reduce;
    $("body").toggleClass("a11y-motion", reduce);
}

// Give every grid box a name and make it reachable with Tab
function labelGrid() {
    $("#grid td.grid__box").each(function () {
        var $box = $(this);
        var names = $box.children(".course").not("#lab_placeholder").map(function () {
            return $(this).attr("data-course-name");
        }).get();
        var lab = $box.children("#lab_placeholder").length ? "Senior research lab" : "";
        var contents = names.length ? names.join(" and ") : (lab || "empty");
        $box.attr({tabindex: "0", role: "button", "aria-label": boxLabel($box) + ": " + contents});
        $box.children("#lab_placeholder").attr({tabindex: "0", role: "button"});
    });
}

$(function () {
    var settings = a11yLoad();
    a11yApply(settings);

    $("#a11y-modal").on("change", "input[type=checkbox]", function () {
        settings[this.id.replace("a11y-", "")] = this.checked;
        try { localStorage.setItem(A11Y_KEY, JSON.stringify(settings)); } catch (e) { /* private mode */ }
        a11yApply(settings);
    });
    $("#a11y-reset").on("click", function () {
        settings = {};
        try { localStorage.removeItem(A11Y_KEY); } catch (e) { /* ignore */ }
        a11yApply(settings);
    });

    // Catalog entries are buttons for keyboard and screen reader users
    $(".catalog__entry").each(function () {
        var $e = $(this);
        $e.attr({tabindex: "0", role: "button",
                 "aria-label": courses_name_for($e) + ". Press Enter to select, then choose a box."});
    });

    // "/" jumps to course search (like many sites); not while typing in a field
    $(document).on("keydown", function (e) {
        if (e.key === "/" && !$(e.target).is("input, textarea, select")) {
            e.preventDefault();
            $("#search-box").trigger("focus");
        }
    });
});

function courses_name_for($entry) {
    return $.trim($entry.find(".catalog__entry__name").first().contents().first().text());
}
