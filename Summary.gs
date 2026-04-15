// ============================================================
// Summary email
//
// Accepts an array of { action, entries[] } results — works for
// both the combined processAllActions path and individual
// per-action triggers.
// ============================================================
function sendSummary(allResults) {
  var mode = CONFIG.DRY_RUN ? "[DRY RUN] " : "";
  var dateStr = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), "yyyy-MM-dd");
  var subject = mode + "Gmail Label Actions Summary — " + dateStr;

  var totalEntries = 0;
  for (var i = 0; i < allResults.length; i++) {
    totalEntries += allResults[i].entries.length;
  }

  var body = buildDetailedBody(allResults);

  if (CONFIG.DRY_RUN) {
    var settingsUrl = "https://script.google.com/home/projects/" +
      ScriptApp.getScriptId() + "/settings";
    body +=
      '<p style="color:#888;margin-top:16px;"><em>' +
      "This is a dry run — no actions were taken. " +
      'To enable processing, set DRY_RUN to false in <a href="' + settingsUrl + '">Script Properties</a>, ' +
      "or run: <code>configure({ DRY_RUN: false })</code>" +
      "</em></p>";
  }

  try {
    GmailApp.sendEmail(CONFIG.SUMMARY_RECIPIENT, subject, "", { htmlBody: body });
  } catch (e) {
    Logger.log("Full summary email failed (" + e.message + "), sending compact fallback.");
    var fallbackBody = buildFallbackBody(allResults);
    GmailApp.sendEmail(CONFIG.SUMMARY_RECIPIENT, subject, "", { htmlBody: fallbackBody });
  }

  applyLabelToSentSummary(subject);
}

// ============================================================
// Detailed HTML body — one table section per action
// ============================================================
function buildDetailedBody(allResults) {
  var sections = [];

  for (var i = 0; i < allResults.length; i++) {
    var result = allResults[i];

    if (result.entries.length === 0) {
      sections.push(
        "<h3>Action Summary: " + escapeHtml(result.action.name) + "</h3>" +
        "<p>This action ran but did not match any threads.</p>"
      );
      continue;
    }

    var verb = CONFIG.DRY_RUN ? result.action.verb.dry : result.action.verb.past;

    // Sort by label then date
    result.entries.sort(function (a, b) {
      if (a.action !== b.action) return a.action.localeCompare(b.action);
      return a.date - b.date;
    });

    var rows = result.entries
      .map(function (entry) {
        return (
          "<tr>" +
          '<td style="padding:4px 8px;border:1px solid #ddd;">' + escapeHtml(entry.subject) + "</td>" +
          '<td style="padding:4px 8px;border:1px solid #ddd;">' + entry.action + "</td>" +
          '<td style="padding:4px 8px;border:1px solid #ddd;">' +
          Utilities.formatDate(entry.date, Session.getScriptTimeZone(), "yyyy-MM-dd HH:mm") +
          "</td>" +
          '<td style="padding:4px 8px;border:1px solid #ddd;text-align:center;">' + entry.messageCount + "</td>" +
          "</tr>"
        );
      })
      .join("\n");

    sections.push(
      "<h3>Action Summary: " + escapeHtml(result.action.name) + "</h3>" +
      "<p>" + verb + " " + result.entries.length + " thread(s).</p>" +
      '<table style="border-collapse:collapse;font-family:sans-serif;font-size:13px;">' +
      "<thead>" +
      '<tr style="background:#f5f5f5;">' +
      '<th style="padding:4px 8px;border:1px solid #ddd;text-align:left;">Subject</th>' +
      '<th style="padding:4px 8px;border:1px solid #ddd;text-align:left;">Action</th>' +
      '<th style="padding:4px 8px;border:1px solid #ddd;text-align:left;">Last Message</th>' +
      '<th style="padding:4px 8px;border:1px solid #ddd;text-align:left;">Messages</th>' +
      "</tr>" +
      "</thead>" +
      "<tbody>" +
      rows +
      "</tbody>" +
      "</table>"
    );
  }

  return sections.join("<hr>");
}

// ============================================================
// Compact fallback — per-label counts grouped by action
// ============================================================
function buildFallbackBody(allResults) {
  var sections = [];

  for (var i = 0; i < allResults.length; i++) {
    var result = allResults[i];

    if (result.entries.length === 0) {
      sections.push(
        "<h3>Action Summary: " + escapeHtml(result.action.name) + "</h3>" +
        "<p>This action ran but did not match any threads.</p>"
      );
      continue;
    }

    var verb = CONFIG.DRY_RUN ? result.action.verb.dry : result.action.verb.past;

    // Tally per label
    var counts = {};
    for (var j = 0; j < result.entries.length; j++) {
      var lbl = result.entries[j].action;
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

    sections.push(
      "<h3>Action Summary: " + escapeHtml(result.action.name) + "</h3>" +
      "<p>" + verb + " " + result.entries.length + " thread(s). " +
      "The detailed summary was too large; here is a per-label breakdown:</p>" +
      '<table style="border-collapse:collapse;font-family:sans-serif;font-size:13px;">' +
      "<thead>" +
      '<tr style="background:#f5f5f5;">' +
      '<th style="padding:4px 8px;border:1px solid #ddd;text-align:left;">Action</th>' +
      '<th style="padding:4px 8px;border:1px solid #ddd;text-align:left;">Threads</th>' +
      "</tr>" +
      "</thead>" +
      "<tbody>" +
      rows +
      "</tbody>" +
      "</table>"
    );
  }

  if (CONFIG.DRY_RUN) {
    var settingsUrl = "https://script.google.com/home/projects/" +
      ScriptApp.getScriptId() + "/settings";
    sections.push(
      '<p style="color:#888;margin-top:16px;"><em>' +
      "This is a dry run — no actions were taken. " +
      'To enable processing, set DRY_RUN to false in <a href="' + settingsUrl + '">Script Properties</a>, ' +
      "or run: <code>configure({ DRY_RUN: false })</code>" +
      "</em></p>"
    );
  }

  return sections.join("<hr>");
}

// ============================================================
// Find the just-sent summary and tag it with deleteAfter1d
// ============================================================
function applyLabelToSentSummary(subject) {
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
