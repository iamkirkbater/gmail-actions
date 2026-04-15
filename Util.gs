// ============================================================
// Paginated Gmail search — fetches all matching threads
// ============================================================
function searchAllThreads(query) {
  var PAGE_SIZE = 500;
  var allThreads = [];
  var start = 0;

  while (true) {
    var batch = GmailApp.search(query, start, PAGE_SIZE);
    allThreads = allThreads.concat(batch);
    if (batch.length < PAGE_SIZE) break;
    start += PAGE_SIZE;
  }

  return allThreads;
}

// ============================================================
// HTML escaping for email subjects in summary tables
// ============================================================
function escapeHtml(text) {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}
