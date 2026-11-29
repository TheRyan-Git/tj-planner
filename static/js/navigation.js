var clearFilter, filter, onSearch, reqFilter, searchTimer;

// Show only catalog entries matching `condition`. Instant (no animation): the old animated
// show/hide checked ":hidden" while a previous animation was still running, so quick
// back-to-back searches could leave matching courses hidden.
filter = function(condition, label) {
  var $entries = $(".catalog__entry");
  var count = 0;
  var first = null;
  $entries.stop(true, true);
  $entries.each(function() {
    var $this = $(this);
    var course = courses[$this.attr("data-course-id")];
    var match = condition(course);
    $this.toggle(match);
    if (match) {
      count += 1;
      if (first == null) {
        first = this;
      }
    }
  });
  // Hide category headings with nothing left under them
  $("#catalog > h3").each(function() {
    var $h = $(this);
    $h.toggle($h.nextUntil("h3", ".catalog__entry").filter(function() { return this.style.display !== "none"; }).length > 0);
  });
  if (first != null) {
    first.scrollIntoView({block: "nearest"});
  }
  var text = (label ? label + ": " : "") + `Showing ${count} of ${$entries.length} courses`;
  $("#filter-status").text(text);
  $("#filter-status").toggleClass("text-primary font-weight-bold", count !== $entries.length);
  if (typeof announce === "function") {
    announce(text);
  }
  return text;
};

onSearch = function() {
  var input = $("#search-box").val();
  if (input == null) {
    return;
  }
  input = input.trim().toLowerCase();
  if (input === "") {
    clearFilter();
    return;
  }
  filter(function(course) {
    return course.full_name.toLowerCase().includes(input) ||
      course.short_name.toLowerCase().includes(input) ||
      String(course.num).toLowerCase().includes(input);   // search by course code too
  }, `"${input}"`);
};

reqFilter = function(set) {
  return function(course) {
    return set.has(course.equivalent + "");
  };
};

clearFilter = function() {
  $("#search-box").val("");
  filter(function(course) {
    return true;
  });
  $("#filter-status").text("Not filtering").removeClass("text-primary font-weight-bold");
};
