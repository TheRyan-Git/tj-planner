$(function() {
  // Search as you type (short delay), Enter searches immediately, Escape clears
  $("#search-box").on("input", function() {
    clearTimeout(searchTimer);
    searchTimer = setTimeout(onSearch, 200);
  }).on("keydown", function(event) {
    if (event.key === "Enter") {
      clearTimeout(searchTimer);
      onSearch();
    } else if (event.key === "Escape") {
      clearFilter();
    }
  });
});
