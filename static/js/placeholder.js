var setMentorship, updateMentorship;

// Research Practicum (Mentorship) takes senior periods 5-7. Instead of stretching the box over
// its neighbors (the original height hack, which overlapped other cells), merge the three cells
// with rowspan and hide the two below.
setMentorship = function(state) {
  var placeholder = $("#lab_placeholder");
  var placeholderBox = $("#cell-5-4");
  var mentorBoxes = $("#cell-6-4, #cell-7-4");
  if (state) {
    placeholder.addClass("mentorship");
    mentorBoxes.find(".course").remove();
    mentorBoxes.addClass("filled").hide();
    placeholderBox.attr("rowspan", 3).addClass("grid__box--practicum");
    placeholderBox.append(placeholder);
    placeholder.text("Research Practicum");
  } else {
    placeholder.removeClass("mentorship");
    mentorBoxes.removeClass("filled").show();
    placeholderBox.removeAttr("rowspan").removeClass("grid__box--practicum");
    placeholderBox.append(placeholder);
    placeholder.text("Senior Research Lab");
  }
  if (typeof renderLab === "function") { renderLab(); }
};

updateMentorship = function() {
  if ($("#mentorshipCheck").is(":checked") && typeof chosenLab !== "undefined") {
    chosenLab = null;   // Research Practicum replaces the lab
  }
  setMentorship($("#mentorshipCheck").is(":checked"));
  return onUpdate();
};
