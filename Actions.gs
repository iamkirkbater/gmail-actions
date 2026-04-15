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
 *   name               — identifier, used in logs and trigger function names
 *   act(thread)        — the action to take on the thread
 *
 * Optional fields (have sensible defaults):
 *   verb               — { past, dry } for summary email wording
 *   labelPattern       — regex to match labels; capture group 1 = number of days
 *   buildSearchQuery   — function(labelName, days) returning a Gmail search query
 *   shouldAct          — function(thread) returning boolean; default: always true
 *   removeLabel        — if true, remove the label after acting; default: false
 */
class Action {
  constructor(config) {
    if (!config.name) throw new Error("Action requires a name");
    if (!config.act) throw new Error("Action '" + config.name + "' requires an act function");

    this.name = config.name;
    this.verb = config.verb || { past: "Processed", dry: "Would process" };
    this.labelPattern = config.labelPattern || null;
    this.buildSearchQuery = config.buildSearchQuery || null;
    this.shouldAct = config.shouldAct || function () { return true; };
    this.act = config.act;
    this.removeLabel = config.removeLabel || false;
  }
}

var ACTIONS = [];
