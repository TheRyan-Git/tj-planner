$(function() {
  $("#search-box").keyup(function(event) {
    if (event.keyCode === 13) {
      onSearch();
    }
  });
});
