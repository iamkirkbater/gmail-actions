// ============================================================
// Test: send a summary with 2000 fake rows to trigger fallback
// This is a separate function here because otherwise you'd
// actually need all of these emails in your inbox.
// ============================================================
function testFallbackSummary() {
  var words = [
    "lorem", "ipsum", "dolor", "sit", "amet", "consectetur", "adipiscing", "elit",
    "sed", "do", "eiusmod", "tempor", "incididunt", "ut", "labore", "et", "dolore",
    "magna", "aliqua", "enim", "ad", "minim", "veniam", "quis", "nostrud",
    "exercitation", "ullamco", "laboris", "nisi", "aliquip", "ex", "ea", "commodo",
    "consequat", "duis", "aute", "irure", "in", "reprehenderit", "voluptate",
    "velit", "esse", "cillum", "fugiat", "nulla", "pariatur", "excepteur", "sint",
    "occaecat", "cupidatat", "non", "proident", "sunt", "culpa", "qui", "officia",
    "deserunt", "mollit", "anim", "id", "est", "laborum",
  ];

  function randomSubject() {
    var len = 5 + Math.floor(Math.random() * 8);
    var parts = [];
    for (var i = 0; i < len; i++) {
      parts.push(words[Math.floor(Math.random() * words.length)]);
    }
    return parts.join(" ");
  }

  var deleteLabels = ["deleteAfter1d", "deleteAfter7d", "deleteAfter14d", "deleteAfter30d"];
  var archiveLabels = ["archiveAfter1d", "archiveAfter3d"];
  var fakeDeleteLog = [];
  var fakeArchiveLog = [];

  for (var i = 0; i < 2000; i++) {
    fakeDeleteLog.push({
      subject: randomSubject(),
      date: new Date(Date.now() - Math.floor(Math.random() * 30 * 86400000)),
      action: deleteLabels[Math.floor(Math.random() * deleteLabels.length)],
      messageCount: 1 + Math.floor(Math.random() * 10),
    });
  }

  for (var i = 0; i < 500; i++) {
    fakeArchiveLog.push({
      subject: randomSubject(),
      date: new Date(Date.now() - Math.floor(Math.random() * 5 * 86400000)),
      action: archiveLabels[Math.floor(Math.random() * archiveLabels.length)],
      messageCount: 1 + Math.floor(Math.random() * 5),
    });
  }

  var allResults = [
    { action: ACTIONS[0], entries: fakeDeleteLog },
    { action: ACTIONS[1], entries: fakeArchiveLog },
  ];

  Logger.log("Sending test summary with " + (fakeDeleteLog.length + fakeArchiveLog.length) + " rows...");
  sendSummary(allResults);
  Logger.log("Test complete — check your inbox.");
}
