// "Report a problem": builds a report with the user's description plus the details needed
// to reproduce it, and sends it by email, GitHub issue, or copy-paste.

function buildReport() {
    var lines = [];
    lines.push("What went wrong:");
    lines.push($.trim($("#report-text").val()) || "(no description)");
    lines.push("");
    lines.push("Version: " + $("a[href*='/commit/']").first().text() + " (" + DATA_VERSION + ")");
    lines.push("Device: " + navigator.userAgent);
    lines.push("Screen: " + window.innerWidth + "x" + window.innerHeight);
    var opts = [];
    $("#a11y-modal input[type=checkbox]:checked").each(function () { opts.push(this.id.replace("a11y-", "")); });
    if (opts.length) { lines.push("Accessibility settings: " + opts.join(", ")); }
    if (window.__errors && window.__errors.length) {
        lines.push("Errors: " + window.__errors.slice(-5).join(" || "));
    }
    if ($("#report-plan").is(":checked")) {
        lines.push("Schedule: " + location.origin + location.pathname + "#plan=" + encodePlan(getPublicString()));
    }
    return lines.join("\n");
}

$(function () {
    var repo = $("a[href*='/commit/']").first().attr("href") || "";
    repo = repo.replace(/\/commit\/.*$/, "");

    $("#report-github").on("click", function () {
        var title = "[Problem] " + ($.trim($("#report-text").val()).split("\n")[0].slice(0, 60) || "Planner issue");
        var url = repo + "/issues/new?labels=bug&title=" + encodeURIComponent(title) +
                  "&body=" + encodeURIComponent(buildReport());
        window.open(url, "_blank", "noopener");
    });
    $("#report-email").on("click", function () {
        var to = "{{FEEDBACK_EMAIL}}";
        window.location.href = "mailto:" + to + "?subject=" + encodeURIComponent("TJ Planner problem") +
                               "&body=" + encodeURIComponent(buildReport());
    });
    $("#report-copy").on("click", function () {
        var text = buildReport();
        navigator.clipboard.writeText(text).then(function () {
            $("#report-modal").modal("hide");
            notify("Report copied. Paste it in a text or email.");
        }, function () {
            window.prompt("Copy this report:", text);
        });
    });
});
