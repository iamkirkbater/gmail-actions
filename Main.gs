// ============================================================
// Main entry point — processes every registered action
// ============================================================
function processAllActions() {
  var allResults = [];

  for (var i = 0; i < ACTIONS.length; i++) {
    var action = ACTIONS[i];
    Logger.log("Running action: " + action.name);
    var entries = action.run();
    allResults.push({ action: action, entries: entries });
  }

  sendSummary(allResults);
}

// ============================================================
// Run a single action by name and send its summary
//
// Each action file defines its own wrapper (e.g. processDelete
// in Delete.gs) that calls this function.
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

  Logger.log("Running action: " + action.name);
  var entries = action.run();
  sendSummary([{ action: action, entries: entries }]);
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

  for (var i = 0; i < ACTIONS.length; i++) {
    var name = ACTIONS[i].name;
    var fnName = "process" + name.charAt(0).toUpperCase() + name.slice(1);
    ScriptApp.newTrigger(fnName)
      .timeBased()
      .everyDays(1)
      .atHour(CONFIG.TRIGGER_HOUR)
      .create();
    Logger.log("Trigger created for " + fnName);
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
