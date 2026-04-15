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
// Shared helper for label-based actions
//
// Scans all user labels for matches against a pattern, builds
// a search query per label, and processes matching threads.
//
// Options:
//   labelPattern       — regex; capture group 1 = number of days
//   buildSearchQuery   — function(labelName, days) returning a Gmail query
//   shouldAct          — function(thread) returning boolean (default: true)
//   act                — function(thread) called when not in dry-run
//   removeLabel        — boolean; remove the label after acting (default: false)
//   actionName         — string; used in log messages
//
// Returns an actionLog array for the summary email.
// ============================================================
function processLabeledThreads(options) {
  var labels = GmailApp.getUserLabels();
  var actionLog = [];
  var actionName = options.actionName || "action";
  var shouldAct = options.shouldAct || function () { return true; };
  var removeLabel = options.removeLabel || false;

  for (var i = 0; i < labels.length; i++) {
    var label = labels[i];
    var labelName = label.getName();
    var match = labelName.match(options.labelPattern);
    if (!match) continue;

    var days = parseInt(match[1], 10);
    var cutoff = new Date();
    cutoff.setDate(cutoff.getDate() - days);

    var query = options.buildSearchQuery(labelName, days);
    Logger.log(actionName + ": searching '" + query + "'");

    var threads = searchAllThreads(query);
    Logger.log("Found " + threads.length + " candidate threads for " + labelName);

    var count = 0;
    for (var j = 0; j < threads.length; j++) {
      var thread = threads[j];

      // Double-check cutoff — search older_than can have edge cases
      if (thread.getLastMessageDate() >= cutoff) continue;
      if (!shouldAct(thread)) continue;

      actionLog.push({
        subject: thread.getFirstMessageSubject(),
        date: thread.getLastMessageDate(),
        action: labelName,
        messageCount: thread.getMessageCount(),
      });
      count++;

      if (!CONFIG.DRY_RUN) {
        options.act(thread);
        if (removeLabel) {
          label.removeFromThread(thread);
        }
      }
    }

    Logger.log(count + " threads " + actionName + "d for " + labelName);
  }

  return actionLog;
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
