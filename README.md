# Gmail Actions

> [!CAUTION]
> This script can permanently delete and modify emails. Use at your own risk. The author takes no responsibility for any loss of data resulting from the use of this script. Always test with `DRY_RUN` enabled before enabling destructive actions.

Automatically process Gmail threads based on label-defined rules. Apply a label like `deleteAfter7d` or `archiveAfter1d` to any email, and Gmail Actions will handle the rest on a nightly schedule.

## Features

- **Label-based rules** — labels follow the pattern `{action}After{N}d` (e.g., `deleteAfter7d`, `archiveAfter30d`)
- **Dry-run mode** — preview what would happen before enabling real processing
- **Daily summary email** — get a report of everything that was processed (auto-deletes after 1 day)
- **Unread protection** — optionally skip unread emails so nothing gets deleted while you're on PTO
- **Fallback for large inboxes** — if the detailed summary is too large to send, a compact per-label breakdown is sent instead
- **Parallel execution** — split actions into individual triggers if you hit the Apps Script 6-minute execution limit

## Supported Actions

| Action | Label Pattern | Example | Behavior |
|---------|--------------|---------|----------|
| Delete | `deleteAfterNd` | `deleteAfter7d` | Moves threads to trash after N days |
| Archive | `archiveAfterNd` | `archiveAfter1d` | Archives threads and removes the label after N days |

## Installation

### Prerequisites

- [Node.js](https://nodejs.org/) installed
- A Google account with Gmail

### Setup

1. Install clasp globally:

   ```sh
   npm install -g @google/clasp
   ```

2. Log in to your Google account:

   ```sh
   clasp login
   ```

3. Clone this repository:

   ```sh
   git clone https://github.com/iamkirkbater/gmail-actions.git
   cd gmail-actions
   ```

4. Create a new Apps Script project:

   ```sh
   clasp create --title "Gmail Actions" --type standalone
   ```

5. Push the code to Apps Script:

   ```sh
   clasp push
   ```

6. Open the project in the Apps Script editor:

   ```sh
   clasp open
   ```

7. Run `setupDailyTrigger` from the editor and authorize the required Gmail permissions when prompted.

8. Run `processAllActions` manually to verify the dry-run output — check your inbox for the summary email.

9. Once satisfied, disable dry-run mode. From the script editor, run:

   ```js
   configure({ DRY_RUN: false })
   ```

   This saves the setting to Script Properties, which persist across `clasp push` — your configuration is never overwritten by code updates.

## Extending with Custom Actions

Gmail Actions is designed as a framework you can extend without modifying any core files. The recommended workflow:

1. **Fork** this repository.
2. **Add new `.gs` files** — each file self-registers its action by pushing onto the `ACTIONS` array. No existing files need to change.
3. **Sync updates** from upstream `main` at any time. Since your custom actions live in separate files, there are no merge conflicts with core framework updates.

Your custom actions can do anything — they aren't limited to label-based rules. See [Adding a New Action](#adding-a-new-action) for details and [`Gemini.gs` on the personalization branch](https://github.com/iamkirkbater/gmail-actions/blob/personalization/Gemini.gs) for a working example.

## Configuration

Configuration is stored in [Script Properties](https://developers.google.com/apps-script/guides/properties), separate from the code. Defaults are defined in `Config.gs` and any Script Properties you set override them.

### Options

| Option | Default | Description |
|--------|---------|-------------|
| `DRY_RUN` | `true` | Preview mode — no emails are modified |
| `SUMMARY_RECIPIENT` | Your email | Where to send the daily summary |
| `DELETE_UNREAD` | `false` | When `false`, unread threads are never deleted |
| `TRIGGER_HOUR` | `2` | Hour of day (0-23) to run, in your project's timezone |

### Helper functions

Set one or more overrides (only the keys you pass are updated):

```js
configure({ DRY_RUN: false, DELETE_UNREAD: true, TRIGGER_HOUR: 3 })
```

View the current effective configuration:

```js
showConfig()
```

Clear all overrides and revert to defaults:

```js
resetConfig()
```

You can also set properties manually in the Apps Script editor under **Project Settings > Script Properties**.

## Adding a New Action

Create a new `.gs` file — no existing files need to be modified. The file self-registers by pushing onto the `ACTIONS` array at the global scope.

An `Action` requires two fields:
- `name` — identifier used in logs, summaries, and trigger function names
- `run()` — executes the action and returns an array of actionLog entries (`{ subject, date, action, messageCount }`)

Optionally provide `verb` (`{ past, dry }`) to customize the summary wording (defaults to "Processed" / "Would process").

### Label-based actions

For actions driven by labels like `myactionAfterNd`, use the `processLabeledThreads` helper in your `run()` function. It handles label matching, search, cutoff checks, and dry-run gating for you.

For example, `Myaction.gs`:

```js
ACTIONS.push(new Action({
  name: "myaction",
  verb: { past: "Processed", dry: "Would process" },
  run: function () {
    return processLabeledThreads({
      actionName: "myaction",
      labelPattern: /^myactionAfter(\d+)d$/,
      buildSearchQuery: function (labelName, days) {
        return "label:" + labelName + " older_than:" + days + "d";
      },
      act: function (thread) {
        // do something with the thread
      },
      removeLabel: true, // set to true if the thread stays in the mailbox after acting
    });
  },
}));

function processMyaction() {
  processActionByName("myaction");
}
```

### Search-based actions

For actions that aren't tied to a label pattern, write your own `run()` with full control over how threads are found and processed. See [`Gemini.gs` on the personalization branch](https://github.com/iamkirkbater/gmail-actions/blob/personalization/Gemini.gs) for a working example of this approach — it demonstrates how to extend the framework in a fork while still being able to sync updates from the core repo.

### Notes

The wrapper function naming convention is `process` + capitalized action name (e.g., `processMyaction`). `setupIndividualTriggers` derives trigger names from the ACTIONS array automatically.

**Important:** The action filename must sort alphabetically after `Actions.gs` (which initializes the empty `ACTIONS` array). Avoid filenames starting with numbers or underscores.

## Trigger Strategies

### Single trigger (default)

Run `setupDailyTrigger()` — all actions run sequentially in one execution. Sends one combined summary email.

### Individual triggers

Run `setupIndividualTriggers()` — each action gets its own trigger and 6-minute execution window. Actions run in parallel and each sends its own summary. Use this if you have a large inbox and the single trigger times out.

## File Structure

```
Actions.gs   — Initializes the ACTIONS registry (must sort first)
Archive.gs   — Archive action (self-registering)
Config.gs    — Configuration defaults and Script Properties helpers
Delete.gs    — Delete action (self-registering)
Main.gs      — Processing loop, trigger management
Summary.gs   — Summary email building, fallback, and label tagging
Util.gs      — Shared utilities (search pagination, HTML escaping)
Test.gs      — Test function to verify the large-email fallback
```

## License

MIT
