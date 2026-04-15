/**
 * Action Registry
 *
 * This file initializes the Action class and ACTIONS array. It MUST sort
 * alphabetically before any action files (Archive.gs, Delete.gs, etc.)
 * because Apps Script executes global code in file order and clasp sorts
 * files alphabetically.
 *
 * Each action file self-registers by calling:
 *   ACTIONS.push(new Action({ ... }))
 *
 * To add a new action, create a new .gs file — no existing files need
 * to be modified.
 */

/**
 * Action class — defines the contract for an action handler.
 *
 * Required fields:
 *   name           — identifier, used in logs and trigger function names
 *   run()          — executes the action, returns an array of actionLog entries
 *                    Each entry: { subject, date, label, messageCount }
 *
 * Optional fields (have sensible defaults):
 *   verb           — { past, dry } for summary email wording
 */
class Action {
  constructor(config) {
    if (!config.name) throw new Error("Action requires a name");
    if (!config.run) throw new Error("Action '" + config.name + "' requires a run function");

    this.name = config.name;
    this.verb = config.verb || { past: "Processed", dry: "Would process" };
    this.run = config.run;
  }
}

var ACTIONS = [];
