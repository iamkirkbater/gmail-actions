/**
 * Gmail Actions — Configuration
 *
 * Automatically processes email threads based on label-defined rules.
 * Each action defines a label pattern, eligibility checks, and what to do.
 *
 * Setup:
 *   1. Install via clasp (see README.md)
 *   2. Run setupDailyTrigger() once to schedule nightly execution
 *   3. Authorize the required Gmail permissions when prompted
 *   4. Run processAllActions() manually to verify dry-run output
 *   5. Once satisfied, run: configure({ DRY_RUN: false })
 */

// ============================================================
// Defaults — override via configure() or Project Settings
// ============================================================
var DEFAULTS = {
  DRY_RUN: true,
  DELETE_UNREAD: false,
  TRIGGER_HOUR: 2,
};

// ============================================================
// Load config: defaults merged with Script Properties overrides
//
// Script Properties persist across clasp push, so user config
// is never overwritten by code updates.
// ============================================================
function loadConfig() {
  var props = PropertiesService.getScriptProperties().getProperties();

  return {
    DRY_RUN: props.DRY_RUN !== undefined ? props.DRY_RUN === "true" : DEFAULTS.DRY_RUN,
    DELETE_UNREAD: props.DELETE_UNREAD !== undefined ? props.DELETE_UNREAD === "true" : DEFAULTS.DELETE_UNREAD,
    SUMMARY_RECIPIENT: props.SUMMARY_RECIPIENT || Session.getActiveUser().getEmail(),
    TRIGGER_HOUR: props.TRIGGER_HOUR !== undefined ? parseInt(props.TRIGGER_HOUR, 10) : DEFAULTS.TRIGGER_HOUR,
  };
}

var CONFIG = loadConfig();

// ============================================================
// Configuration helpers — run from the script editor or clasp
//
//   configure({ DRY_RUN: false, TRIGGER_HOUR: 3 })
//   showConfig()
//   resetConfig()
// ============================================================

/**
 * Save configuration overrides to Script Properties.
 * Only the keys you pass are updated; others keep their current values.
 *
 * Example: configure({ DRY_RUN: false, DELETE_UNREAD: true })
 */
function configure(overrides) {
  var props = PropertiesService.getScriptProperties();
  var keys = Object.keys(overrides);
  for (var i = 0; i < keys.length; i++) {
    props.setProperty(keys[i], String(overrides[keys[i]]));
  }
  // Reload so the rest of this execution sees the new values
  CONFIG = loadConfig();
  Logger.log("Configuration saved:");
  showConfig();
}

/**
 * Log the current effective configuration.
 */
function showConfig() {
  Logger.log(JSON.stringify(CONFIG, null, 2));
}

/**
 * Clear all overrides and revert to defaults.
 */
function resetConfig() {
  PropertiesService.getScriptProperties().deleteAllProperties();
  CONFIG = loadConfig();
  Logger.log("All overrides cleared. Using defaults:");
  showConfig();
}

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
var ACTIONS = [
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
