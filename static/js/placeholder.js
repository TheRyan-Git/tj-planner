var setMentorship, updateMentorship;

setMentorship = function(state) {
  var mentorBoxes, middleBox, placeholder, placeholderBox;
  placeholder = $("#lab_placeholder");
  placeholderBox = $("#cell-5-4");
  mentorBoxes = $("#cell-6-4, #cell-7-4");
  middleBox = $("#cell-6-4");
  if (state) {
    placeholder.addClass("mentorship");
    mentorBoxes.empty();
    mentorBoxes.addClass("filled");
    placeholderBox.addClass("grid__box--joined");
    mentorBoxes.addClass("grid__box--joined");
    middleBox.append(placeholder);
    placeholder.text("Research Practicum");
    if (typeof renderLab === "function") { renderLab(); }
  } else {
    placeholder.removeClass("mentorship");
    mentorBoxes.removeClass("filled");
    placeholderBox.removeClass("grid__box--joined");
    mentorBoxes.removeClass("grid__box--joined");
    placeholderBox.append(placeholder);
    placeholder.text("Senior Research Lab");
    if (typeof renderLab === "function") { renderLab(); }
  }
};

updateMentorship = function() {
  if ($("#mentorshipCheck").is(":checked") && typeof chosenLab !== "undefined") {
    chosenLab = null;   // Research Practicum replaces the lab
  }
  setMentorship($("#mentorshipCheck").is(":checked"));
  return onUpdate();
};
