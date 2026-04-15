// ============================================================
// Gemini meeting notes — self-registers into the ACTIONS array
//
// Finds emails from Gemini with "Notes" in the subject that are
// still in the inbox, marks them as read, labels them
// "Meeting Notes", and archives them.
// ============================================================
ACTIONS.push(new Action({
  name: "gemini-notes",
  verb: { past: "Filed", dry: "Would file" },
  run: function () {
    var query = "from:gemini subject:Notes in:inbox";
    Logger.log("gemini-notes: searching '" + query + "'");

    var threads = searchAllThreads(query);
    Logger.log("Found " + threads.length + " candidate threads");

    var actionLog = [];
    var count = 0;

    for (var i = 0; i < threads.length; i++) {
      var thread = threads[i];

      actionLog.push({
        subject: thread.getFirstMessageSubject(),
        date: thread.getLastMessageDate(),
        action: "gemini-notes",
        messageCount: thread.getMessageCount(),
      });
      count++;

      if (!CONFIG.DRY_RUN) {
        thread.markRead();

        var label = GmailApp.getUserLabelByName("Meeting Notes");
        if (!label) {
          label = GmailApp.createLabel("Meeting Notes");
        }
        label.addToThread(thread);

        thread.moveToArchive();
      }
    }

    Logger.log(count + " threads processed for gemini-notes");
    return actionLog;
  },
}));

// Per-action entry point for individual triggers
function processGeminiNotes() {
  processActionByName("gemini-notes");
}
