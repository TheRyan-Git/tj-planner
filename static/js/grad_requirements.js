var SIMPLE_CONDITIONS, checkSimpleConditions, hasTag, languageFromName, showGradReq, showGradState;

hasTag = function(course, tag) {
  return course.tags !== undefined && course.tags.indexOf(tag) !== -1;
};

// Requirements that are just "count the credits of courses matching X".
// The number of boxes for each one is set in build.py (REQUIREMENTS).
SIMPLE_CONDITIONS = [
  [
    "math",
    function(course) {
      return hasTag(course, "math"); // Algebra 1 doesn't count, and isn't in the list
    }
  ],
  [
    "history",
    function(course) {
      return hasTag(course, "ss4"); // AP Human Geography or a "satisfies World History 1" course
    }
  ],
  [
    "pe",
    function(course) {
      return course.equivalent === PE_9 || course.equivalent === PE_10;
    }
  ],
  [
    "econ",
    function(course) {
      return hasTag(course, "epf");
    }
  ],
  [
    "calc",
    function(course) {
      return hasTag(course, "calc");
    }
  ],
  [
    "physics",
    function(course) {
      return hasTag(course, "phys");
    }
  ],
  [
    "sci4",
    function(course) {
      return hasTag(course, "star") && course.category === "Science";
    }
  ]
];

// Sometimes the obvious solution works
showGradState = function(state) {
  var name, num, results;
  results = [];
  for (name in state) {
    num = state[name];
    results.push(showGradReq(name, num));
  }
  return results;
};

showGradReq = function(name, num) {
  var boxes, checked, entry, floor, unchecked;
  entry = $(`#grad-${name}`);
  boxes = entry.find("i");
  floor = Math.round(num - 0.5);
  // Yes, I'm inferring how many are required from the number of checkboxes. Stop laughing.
  if (boxes.length > floor) {
    entry.addClass("table-danger");
    entry.removeClass("table-success");
    checked = boxes.slice(0, floor);
    unchecked = boxes.slice(floor);
    checked.each(function() {
      var $this;
      $this = $(this); // once again
      $this.addClass("fa-check-square");
      $this.removeClass("fa-square");
      return $this.removeClass("fa-minus-square");
    });
    return unchecked.each(function() {
      var $this;
      $this = $(this);
      $this.addClass("fa-square");
      $this.removeClass("fa-check-square");
      return $this.removeClass("fa-minus-square");
    });
  } else {
    entry.addClass("table-success");
    entry.removeClass("table-danger");
    return boxes.each(function() {
      var $this;
      $this = $(this);
      $this.addClass("fa-check-square");
      $this.removeClass("fa-square");
      return $this.removeClass("fa-minus-square");
    });
  }
};

checkSimpleConditions = function(past, grad) {
  var entry, i, len, name;
  past.forEach(function(id) {
    var condition, course, entry, i, len, name, results;
    course = courses[id];
    results = [];
    for (i = 0, len = SIMPLE_CONDITIONS.length; i < len; i++) {
      entry = SIMPLE_CONDITIONS[i];
      name = entry[0];
      condition = entry[1];
      if (condition(course)) {
        if (course.semester) {
          results.push(grad[name] += 1);
        } else {
          results.push(grad[name] += 2);
        }
      } else {
        results.push(void 0);
      }
    }
    return results;
  });
  for (i = 0, len = SIMPLE_CONDITIONS.length; i < len; i++) {
    entry = SIMPLE_CONDITIONS[i];
    name = entry[0];
    grad[name] /= 2;
  }
  return grad;
};

languageFromName = function(name, course) {
  var split;
  if (course !== undefined && course.lang) {
    return course.lang;
  }
  // I apologize in advance for this function.
  split = name.split(/[ -]/);
  if (split[0] === "AP") {
    return split[1];
  } else {
    return split[0];
  }
};
