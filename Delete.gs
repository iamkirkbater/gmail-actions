// ============================================================
// Delete action — self-registers into the ACTIONS array
// ============================================================
ACTIONS.push(new Action({
  name: "delete",
  verb: { past: "Deleted", dry: "Would delete" },
  run: function () {
    return processLabeledThreads({
      actionName: "delete",
      labelPattern: /^deleteAfter(\d+)d$/,
      buildSearchQuery: function (labelName, days) {
        return "label:" + labelName + " older_than:" + days + "d";
      },
      shouldAct: function (thread) {
        if (!CONFIG.DELETE_UNREAD && thread.isUnread()) return false;
        return true;
      },
      act: function (thread) {
        thread.moveToTrash();
      },
    });
  },
}));

// Per-action entry point for individual triggers
function processDelete() {
  processActionByName("delete");
}
