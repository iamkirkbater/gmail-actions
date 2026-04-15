/**
 * Gmail Label Actions
 *
 * Automatically deletes email threads based on label-defined retention periods.
 * Labels follow the pattern: deleteAfterNd (e.g., deleteAfter7d, deleteAfter30d)
 *
 * Setup:
 *   1. Open https://script.google.com and create a new project
 *   2. Paste this file into the editor
 *   3. Run setupDailyTrigger() once to schedule nightly execution
 *   4. Authorize the required Gmail permissions when prompted
 *   5. Run processLabeledEmails() manually to verify dry-run output
 *   6. Once satisfied, set DRY_RUN to false
 */

// ============================================================
// Configuration
// ============================================================
const CONFIG = {
  // Set to true to preview what would be deleted without actually deleting.
  // The summary email will show what *would* have been deleted.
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
// Main entry point — processes all deleteAfterNd labels
// ============================================================
function processLabeledEmails() {
  const labels = GmailApp.getUserLabels();
  const pattern = /^deleteAfter(\d+)d$/;
  const mapLog = {};
  const actionLog = [];

  labels.sort()

  for (const label of labels) {
    const labelName = label.getName();
    Logger.log("parsing label " + labelName);
    const match = labelName.match(pattern);
    if (!match) continue;

    mapLog[labelName] = {total: 0, deleted: 0};
    let count = 0;
    const days = parseInt(match[1], 10);
    const cutoff = new Date();
    cutoff.setDate(cutoff.getDate() - days);

    const threads = getAllThreadsForLabel(label);
    mapLog[labelName].total = threads.length;

    Logger.log("Found " + threads.length + " threads for label. Processing...")
    for (const thread of threads) {
      if (shouldDelete(thread, cutoff)) {
        actionLog.push({
          subject: thread.getFirstMessageSubject(),
          date: thread.getLastMessageDate(),
          label: label.getName(),
          messageCount: thread.getMessageCount(),
        });
        count++;

        if (!CONFIG.DRY_RUN) {
          thread.moveToTrash();
        }
      }
    }
    mapLog[labelName].deleted = count;
    Logger.log(count + " threads removed for " + labelName)
  }

  Logger.log(mapLog)
  sendSummary(actionLog);
}

// ============================================================
// Determines whether a thread should be deleted
// ============================================================
function shouldDelete(thread, cutoff) {
  function meetsCutoff(cutoff, lastMessageDate) {
    return lastMessageDate < cutoff;
  }

  function shouldDeleteIfUnread() {
    if (!CONFIG.DELETE_UNREAD && thread.isUnread()) return false;
    return true;
  }

  return meetsCutoff(cutoff, thread.getLastMessageDate()) && shouldDeleteIfUnread();
}

// ============================================================
// Fetch all threads for a label, paginating past the 500 limit
// ============================================================
function getAllThreadsForLabel(label) {
  const PAGE_SIZE = 500;
  let allThreads = [];
  let start = 0;

  while (true) {
    const batch = label.getThreads(start, PAGE_SIZE);
    allThreads = allThreads.concat(batch);
    if (batch.length < PAGE_SIZE) break;
    start += PAGE_SIZE;
  }

  return allThreads;
}

// ============================================================
// Summary email
// ============================================================
function sendSummary(actionLog) {
  const mode = CONFIG.DRY_RUN ? "[DRY RUN] " : "";
  const dateStr = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), "yyyy-MM-dd");
  const subject = mode + "Gmail Label Actions Summary — " + dateStr;

  let body;

  if (actionLog.length === 0) {
    body = "<p>No email threads matched any deletion rules today.</p>";
  } else {
    const verb = CONFIG.DRY_RUN ? "Would delete" : "Deleted";

    // Sort by label then date for readability
    actionLog.sort(function (a, b) {
      if (a.label !== b.label) return a.label.localeCompare(b.label);
      return a.date - b.date;
    });

    const rows = actionLog
      .map(function (entry) {
        return (
          "<tr>" +
          '<td style="padding:4px 8px;border:1px solid #ddd;">' + escapeHtml(entry.subject) + "</td>" +
          '<td style="padding:4px 8px;border:1px solid #ddd;">' + entry.label + "</td>" +
          '<td style="padding:4px 8px;border:1px solid #ddd;">' +
          Utilities.formatDate(entry.date, Session.getScriptTimeZone(), "yyyy-MM-dd HH:mm") +
          "</td>" +
          '<td style="padding:4px 8px;border:1px solid #ddd;text-align:center;">' + entry.messageCount + "</td>" +
          "</tr>"
        );
      })
      .join("\n");

    body =
      "<p>" + verb + " <strong>" + actionLog.length + "</strong> thread(s):</p>" +
      '<table style="border-collapse:collapse;font-family:sans-serif;font-size:13px;">' +
      "<thead>" +
      '<tr style="background:#f5f5f5;">' +
      '<th style="padding:4px 8px;border:1px solid #ddd;text-align:left;">Subject</th>' +
      '<th style="padding:4px 8px;border:1px solid #ddd;text-align:left;">Label</th>' +
      '<th style="padding:4px 8px;border:1px solid #ddd;text-align:left;">Last Message</th>' +
      '<th style="padding:4px 8px;border:1px solid #ddd;text-align:left;">Messages</th>' +
      "</tr>" +
      "</thead>" +
      "<tbody>" +
      rows +
      "</tbody>" +
      "</table>";
  }

  if (CONFIG.DRY_RUN) {
    body +=
      '<p style="color:#888;margin-top:16px;"><em>' +
      "This is a dry run — no emails were deleted. " +
      "Set DRY_RUN to false in the script configuration to enable deletion." +
      "</em></p>";
  }

  try {
    GmailApp.sendEmail(CONFIG.SUMMARY_RECIPIENT, subject, "", { htmlBody: body });
  } catch (e) {
    Logger.log("Full summary email failed (" + e.message + "), sending compact fallback.");
    var fallbackBody = buildFallbackBody(actionLog);
    GmailApp.sendEmail(CONFIG.SUMMARY_RECIPIENT, subject, "", { htmlBody: fallbackBody });
  }

  // Apply the deleteAfter1d label to the summary email so it self-cleans
  applyLabelToSentSummary(subject);
}

// ============================================================
// Compact fallback when the full summary is too large to send
// ============================================================
function buildFallbackBody(actionLog) {
  var verb = CONFIG.DRY_RUN ? "Would delete" : "Deleted";

  // Tally threads per label
  var counts = {};
  for (var i = 0; i < actionLog.length; i++) {
    var lbl = actionLog[i].label;
    counts[lbl] = (counts[lbl] || 0) + 1;
  }

  var rows = Object.keys(counts)
    .sort()
    .map(function (lbl) {
      return (
        "<tr>" +
        '<td style="padding:4px 8px;border:1px solid #ddd;">' + lbl + "</td>" +
        '<td style="padding:4px 8px;border:1px solid #ddd;text-align:center;">' + counts[lbl] + "</td>" +
        "</tr>"
      );
    })
    .join("\n");

  var body =
    "<p>" + verb + " <strong>" + actionLog.length + "</strong> thread(s) total. " +
    "The detailed summary was too large to send; here is a per-label breakdown:</p>" +
    '<table style="border-collapse:collapse;font-family:sans-serif;font-size:13px;">' +
    "<thead>" +
    '<tr style="background:#f5f5f5;">' +
    '<th style="padding:4px 8px;border:1px solid #ddd;text-align:left;">Label</th>' +
    '<th style="padding:4px 8px;border:1px solid #ddd;text-align:left;">Threads</th>' +
    "</tr>" +
    "</thead>" +
    "<tbody>" +
    rows +
    "</tbody>" +
    "</table>";

  if (CONFIG.DRY_RUN) {
    body +=
      '<p style="color:#888;margin-top:16px;"><em>' +
      "This is a dry run — no emails were deleted. " +
      "Set DRY_RUN to false in the script configuration to enable deletion." +
      "</em></p>";
  }

  return body;
}

// ============================================================
// Find the just-sent summary and tag it with deleteAfter1d
// ============================================================
function applyLabelToSentSummary(subject) {
  // Brief pause so Gmail indexes the sent message
  Utilities.sleep(3000);

  var results = GmailApp.search('in:sent subject:"' + subject + '" newer_than:1d', 0, 1);
  if (results.length === 0) {
    Logger.log("Could not find sent summary email to apply label.");
    return;
  }

  var label = GmailApp.getUserLabelByName("deleteAfter1d");
  if (!label) {
    label = GmailApp.createLabel("deleteAfter1d");
  }

  label.addToThread(results[0]);
}

// ============================================================
// HTML escaping for email subjects in the summary table
// ============================================================
function escapeHtml(text) {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

// ============================================================
// Test: send a summary with 2000 fake rows to trigger fallback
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
    "deserunt", "mollit", "anim", "id", "est", "laborum"
  ];

  function randomSubject() {
    var len = 5 + Math.floor(Math.random() * 8);
    var parts = [];
    for (var i = 0; i < len; i++) {
      parts.push(words[Math.floor(Math.random() * words.length)]);
    }
    return parts.join(" ");
  }

  var labels = ["deleteAfter1d", "deleteAfter7d", "deleteAfter14d", "deleteAfter30d"];
  var fakeLog = [];

  for (var i = 0; i < 2000; i++) {
    fakeLog.push({
      subject: randomSubject(),
      date: new Date(Date.now() - Math.floor(Math.random() * 30 * 86400000)),
      label: labels[Math.floor(Math.random() * labels.length)],
      messageCount: 1 + Math.floor(Math.random() * 10),
    });
  }

  Logger.log("Sending test summary with " + fakeLog.length + " rows...");
  sendSummary(fakeLog);
  Logger.log("Test complete — check your inbox.");
}

// ============================================================
// Trigger management — run once to set up the nightly schedule
// ============================================================
function setupDailyTrigger() {
  Logger.log("Setup daily trigger...")
  removeTrigger();

  ScriptApp.newTrigger("processLabeledEmails")
    .timeBased()
    .everyDays(1)
    .atHour(CONFIG.TRIGGER_HOUR)
    .create();

  Logger.log("Daily trigger created. Will run around " + CONFIG.TRIGGER_HOUR + ":00.");
}

function removeTrigger() {
  Logger.log("removing triggers...")
  var triggers = ScriptApp.getProjectTriggers();
  for (var i = 0; i < triggers.length; i++) {
    if (triggers[i].getHandlerFunction() === "processLabeledEmails") {
      ScriptApp.deleteTrigger(triggers[i]);
    }
  }
  Logger.log("Existing triggers for processLabeledEmails removed.");
}
