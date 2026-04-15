// ============================================================
// Main entry point — processes every registered action
// ============================================================
function processAllActions() {
  var labels = GmailApp.getUserLabels();
  var allResults = [];

  for (var i = 0; i < ACTIONS.length; i++) {
    var actionLog = processAction(ACTIONS[i], labels);
    allResults.push({ action: ACTIONS[i], entries: actionLog });
  }

  sendSummary(allResults);
}

// ============================================================
// Generic action processor
// ============================================================
function processAction(action, labels) {
  var actionLog = [];

  for (var i = 0; i < labels.length; i++) {
    var label = labels[i];
    var labelName = label.getName();
    var match = labelName.match(action.labelPattern);
    if (!match) continue;

    var days = parseInt(match[1], 10);
    var cutoff = new Date();
    cutoff.setDate(cutoff.getDate() - days);

    var query = action.buildSearchQuery(labelName, days);
    Logger.log(action.name + ": searching '" + query + "'");

    var threads = searchAllThreads(query);
    Logger.log("Found " + threads.length + " candidate threads for " + labelName);

    var count = 0;
    for (var j = 0; j < threads.length; j++) {
      var thread = threads[j];

      // Double-check cutoff — search older_than can have edge cases
      if (thread.getLastMessageDate() >= cutoff) continue;
      if (action.shouldAct && !action.shouldAct(thread)) continue;

      actionLog.push({
        subject: thread.getFirstMessageSubject(),
        date: thread.getLastMessageDate(),
        label: labelName,
        messageCount: thread.getMessageCount(),
      });
      count++;

      if (!CONFIG.DRY_RUN) {
        action.act(thread);
        if (action.removeLabel) {
          label.removeFromThread(thread);
        }
      }
    }

    Logger.log(count + " threads " + action.name + "d for " + labelName);
  }

  return actionLog;
}

// ============================================================
// Per-action entry points (one per registered action)
//
// These thin wrappers let you create individual triggers via
// setupIndividualTriggers() so each action gets its own
// 6-minute execution window and can run in parallel.
// ============================================================
function processDelete() {
  processActionByName("delete");
}

function processArchive() {
  processActionByName("archive");
}

// ============================================================
// Helper — run a single action by name and send its summary
// ============================================================
function processActionByName(name) {
  var action = null;
  for (var i = 0; i < ACTIONS.length; i++) {
    if (ACTIONS[i].name === name) {
      action = ACTIONS[i];
      break;
    }
  }
  if (!action) {
    Logger.log("Unknown action: " + name);
    return;
  }

  var labels = GmailApp.getUserLabels();
  var actionLog = processAction(action, labels);
  sendSummary([{ action: action, entries: actionLog }]);
}

// ============================================================
// Trigger management
// ============================================================

/**
 * Creates a single nightly trigger that runs all actions sequentially.
 * Use this unless you hit the 6-minute execution limit.
 */
function setupDailyTrigger() {
  Logger.log("Setup daily trigger...");
  removeTrigger("processAllActions");

  ScriptApp.newTrigger("processAllActions")
    .timeBased()
    .everyDays(1)
    .atHour(CONFIG.TRIGGER_HOUR)
    .create();

  Logger.log("Daily trigger created. Will run around " + CONFIG.TRIGGER_HOUR + ":00.");
}

/**
 * Creates one trigger per action so they run in parallel, each with
 * its own 6-minute window. Each action sends its own summary email.
 */
function setupIndividualTriggers() {
  Logger.log("Setting up individual triggers...");
  removeAllTriggers();

  var wrappers = ["processDelete", "processArchive"];
  for (var i = 0; i < wrappers.length; i++) {
    ScriptApp.newTrigger(wrappers[i])
      .timeBased()
      .everyDays(1)
      .atHour(CONFIG.TRIGGER_HOUR)
      .create();
    Logger.log("Trigger created for " + wrappers[i]);
  }
}

function removeTrigger(functionName) {
  var triggers = ScriptApp.getProjectTriggers();
  for (var i = 0; i < triggers.length; i++) {
    if (triggers[i].getHandlerFunction() === functionName) {
      ScriptApp.deleteTrigger(triggers[i]);
    }
  }
}

function removeAllTriggers() {
  var triggers = ScriptApp.getProjectTriggers();
  for (var i = 0; i < triggers.length; i++) {
    ScriptApp.deleteTrigger(triggers[i]);
  }
  Logger.log("All triggers removed.");
}
