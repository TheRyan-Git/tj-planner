var clearFilter, filter, onSearch, reqFilter;

filter = function(condition) {
  var $entries, $this, count, course, first, i, j, ref;
  $("#filter-status").text("Filtering...");
  count = 0;
  $entries = $(".catalog__entry");
  first = null;
  for (i = j = 0, ref = $entries.length; (0 <= ref ? j < ref : j > ref); i = 0 <= ref ? ++j : --j) {
    $this = $($entries[i]);
    course = courses[$this.attr("data-course-id")];
    if (condition(course)) {
      count += 1;
      if (first == null) {
        first = $this[0];
      }
      if ($this.is(":hidden")) {
        $this.show("fast");
      }
    } else if (!$this.is(":hidden")) {
      $this.hide("fast");
    }
  }
  if (first != null) {
    first.scrollIntoView();
  }
  return $("#filter-status").text(`Showing ${count} of ${$entries.length} courses`);
};

onSearch = function() {
  var input;
  input = $("#search-box").val();
  if (input == null) {
    return;
  }
  input = input.toLowerCase();
  filter(function(course) {
    return course.full_name.toLowerCase().includes(input) || course.short_name.toLowerCase().includes(input);
  });
  if (input === "") {
    $("#filter-status").text("Not filtering");
  }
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
  $("#filter-status").text("Not filtering");
};
