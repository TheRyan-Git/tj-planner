var sortLabs;

sortLabs = function() {
  var $lab, firstGreen, firstWhite, i, lab, len, list, table;
  table = $("#lab-list > tbody")[0];
  list = $("#lab-list > tbody").find("tr").toArray();
  firstGreen = null;
  firstWhite = null;
  for (i = 0, len = list.length; i < len; i++) {
    lab = list[i];
    $lab = $(lab);
    if ($lab.hasClass("table-primary")) {
      if (firstGreen) {
        table.insertBefore(lab, firstGreen);
      } else if (firstWhite) {
        table.insertBefore(lab, firstWhite);
      }
    } else if ($lab.hasClass("table-success")) {
      if (firstWhite) {
        table.insertBefore(lab, firstWhite);
      }
      if (!firstGreen) {
        firstGreen = lab;
      }
    } else {
      if (!firstWhite) {
        firstWhite = lab;
      }
    }
  }
};
