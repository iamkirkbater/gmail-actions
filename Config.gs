/**
 * Gmail Label Actions — Configuration
 *
 * Automatically processes email threads based on label-defined rules.
 * Each action defines a label pattern, eligibility checks, and what to do.
 *
 * Setup:
 *   1. Open https://script.google.com and create a new project
 *   2. Create one .gs file per source file and paste the contents
 *   3. Run setupDailyTrigger() once to schedule nightly execution
 *   4. Authorize the required Gmail permissions when prompted
 *   5. Run processAllActions() manually to verify dry-run output
 *   6. Once satisfied, set DRY_RUN to false
 */

// ============================================================
// Configuration
// ============================================================
const CONFIG = {
  // Set to true to preview what would happen without actually doing it.
  DRY_RUN: true,

  // Where to send the daily summary email.
  SUMMARY_RECIPIENT: Session.getActiveUser().getEmail(),

  // When false, only delete threads that have been read.
  // Prevents deletion of emails missed over weekends or PTO.
  DELETE_UNREAD: false,

  // Hour of day (0-23) to run, in your Apps Script project timezone.
  TRIGGER_HOUR: 2,
};

// ============================================================
// Action Registry
//
// Each action defines:
//   name          — identifier, used in logs and trigger function names
//   verb          — { past, dry } for summary email wording
//   labelPattern  — regex to match labels; capture group 1 = number of days
//   buildSearchQuery(labelName, days) — Gmail search to pre-filter threads
//   shouldAct(thread)  — additional eligibility check (return true to proceed)
//   act(thread)        — the action to take on the thread
//   removeLabel        — if true, remove the label after acting (useful for
//                        actions like archive where the thread stays in the
//                        mailbox and would otherwise match again next run)
//
// To add a new action:
//   1. Add an entry here
//   2. Add a one-line wrapper function in Main.gs (see processDelete)
// ============================================================
const ACTIONS = [
  {
    name: "delete",
    verb: { past: "Deleted", dry: "Would delete" },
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
    removeLabel: false,
  },
  {
    name: "archive",
    verb: { past: "Archived", dry: "Would archive" },
    labelPattern: /^archiveAfter(\d+)d$/,
    buildSearchQuery: function (labelName, days) {
      return "label:" + labelName + " older_than:" + days + "d";
    },
    shouldAct: function (thread) {
      return true;
    },
    act: function (thread) {
      thread.moveToArchive();
    },
    removeLabel: true,
  },
];
