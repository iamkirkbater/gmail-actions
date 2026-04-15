// ============================================================
// Archive action — self-registers into the ACTIONS array
// ============================================================
ACTIONS.push(new Action({
  name: "archive",
  verb: { past: "Archived", dry: "Would archive" },
  run: function () {
    return processLabeledThreads({
      actionName: "archive",
      labelPattern: /^archiveAfter(\d+)d$/,
      buildSearchQuery: function (labelName, days) {
        return "label:" + labelName + " older_than:" + days + "d";
      },
      act: function (thread) {
        thread.moveToArchive();
      },
      removeLabel: true,
    });
  },
}));

// Per-action entry point for individual triggers
function processArchive() {
  processActionByName("archive");
}
