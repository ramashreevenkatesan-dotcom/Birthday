/**
 * Google Apps Script for CHAPTER 19 — MY BIRTHDAY UNIVERSE (9-Page Edition)
 *
 * Target Email: vrama1226@gmail.com
 * Target Spreadsheet: "Chapter 19 Birthday Website Responses"
 * Target Sheet Tab: "BirthdayResponses"
 *
 * Handles:
 *  - doPost(e): receives form submission from all 9 pages
 *  - Anti-spam & duplicate prevention without losing email retries
 *  - Automatically creates or reuses "Chapter 19 Birthday Website Responses" & tab "BirthdayResponses"
 *  - Stores Submission ID, Date, Time, Email Delivery Status, and all page answers in one row
 *  - Sends formatted HTML notification email to vrama1226@gmail.com
 *  - If email fails on first try and user retries with the same Submission ID, retries email WITHOUT creating a duplicate row
 */

var TARGET_EMAIL = "vrama1226@gmail.com";
var SPREADSHEET_NAME = "Chapter 19 Birthday Website Responses";
var SHEET_NAME = "BirthdayResponses";

function getOrCreateSpreadsheet() {
  var ss = null;
  try {
    var files = DriveApp.getFilesByName(SPREADSHEET_NAME);
    if (files.hasNext()) {
      ss = SpreadsheetApp.open(files.next());
    }
  } catch (driveErr) {
    // Fallback if DriveApp scope is not authorized
  }

  if (!ss) {
    ss = SpreadsheetApp.getActiveSpreadsheet();
    if (ss && ss.getName() !== SPREADSHEET_NAME) {
      try {
        ss.rename(SPREADSHEET_NAME);
      } catch (renameErr) {}
    }
  }

  if (!ss) {
    ss = SpreadsheetApp.create(SPREADSHEET_NAME);
  }
  return ss;
}

function getOrCreateSheet(ss) {
  var sheet = ss.getSheetByName(SHEET_NAME);
  if (!sheet) {
    sheet = ss.insertSheet(SHEET_NAME);
    var headers = [
      "Submission ID",
      "Submission Date (IST)",
      "Submission Time (IST)",
      "Email Delivery Status",
      // Page 2: Welcome
      "P2: Visitor Name",
      "P2: Relationship",
      // Page 3: Heart
      "P3: First Impression",
      "P3: Genuinely Like",
      "P3: Made You Smile",
      "P3: Different from Others",
      "P3: Describe in 3 Words",
      // Page 4: Memory Lane
      "P4: Favourite Memory",
      "P4: Moment to Relive",
      "P4: Unexpectedly Happy",
      "P4: Unforgettable Moment",
      // Page 5: How You See Me
      "P5: Strongest Quality",
      "P5: Emotional or Practical",
      "P5: Behind My Smile",
      "P5: Never Change",
      "P5: One Improvement",
      // Page 6: Our Relationship
      "P6: Bond Meaning",
      "P6: Comfortable Being Yourself",
      "P6: Wish We Did Together",
      "P6: Never Lose About Bond",
      "P6: Always Wanted to Tell",
      // Page 7: Just For Fun
      "P7: Colour Personality",
      "P7: Song Reminder",
      "P7: Movie Character",
      "P7: Funny Nickname",
      "P7: Day Choice",
      // Page 8: Letter
      "P8: Birthday Letter",
      "P8: Birthday Wishes",
      "P8: Anything Else",
      // Page 9: Completion
      "P9: Completion Status"
    ];
    sheet.appendRow(headers);
    sheet.getRange(1, 1, 1, headers.length).setFontWeight("bold").setBackground("#FDEAF2").setFontColor("#641B3D");
    sheet.setFrozenRows(1);
  }
  return sheet;
}

function jsonResponse(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

function doPost(e) {
  var lock = LockService.getScriptLock();
  try {
    lock.waitLock(30000);
  } catch (err) {
    return jsonResponse({
      status: "error",
      sheetSaved: false,
      emailSent: false,
      message: "Server busy. Please try again."
    });
  }

  try {
    var data = {};
    if (e && e.postData && e.postData.contents) {
      try {
        data = JSON.parse(e.postData.contents);
      } catch (jsonErr) {
        data = e.parameter || {};
      }
    } else if (e && e.parameter) {
      data = e.parameter;
    }

    // Input validation & basic anti-spam
    var visitorName = (data.visitorName || "").trim();
    if (!visitorName) {
      return jsonResponse({
        status: "error",
        sheetSaved: false,
        emailSent: false,
        message: "Visitor name is required."
      });
    }

    if (data.honeypot && String(data.honeypot).trim() !== "") {
      return jsonResponse({
        status: "error",
        sheetSaved: false,
        emailSent: false,
        message: "Spam detected."
      });
    }

    var now = new Date();
    var submissionId = data.submissionId || ("CH19-" + Utilities.formatDate(now, "Asia/Kolkata", "yyyyMMdd-HHmmss") + "-" + Math.floor(1000 + Math.random() * 9000));
    var istDate = Utilities.formatDate(now, "Asia/Kolkata", "dd MMM yyyy");
    var istTime = Utilities.formatDate(now, "Asia/Kolkata", "hh:mm:ss a") + " (IST)";
    var istTimestamp = istDate + ", " + istTime;

    var ss = getOrCreateSpreadsheet();
    var sheet = getOrCreateSheet(ss);

    // Check if submissionId already exists to prevent duplicate spreadsheet rows
    var existingRowNumber = -1;
    var existingEmailStatus = "";
    var lastRow = sheet.getLastRow();
    if (lastRow > 1) {
      var existingValues = sheet.getRange(2, 1, lastRow - 1, 4).getValues();
      for (var i = 0; i < existingValues.length; i++) {
        if (existingValues[i][0] === submissionId) {
          existingRowNumber = i + 2;
          existingEmailStatus = String(existingValues[i][3] || "");
          break;
        }
      }
    }

    if (existingRowNumber > 0) {
      // Submission already saved in Google Sheets
      if (existingEmailStatus.indexOf("Sent") === 0) {
        return jsonResponse({
          status: "success",
          sheetSaved: true,
          emailSent: true,
          duplicate: true,
          message: "Response already saved and emailed.",
          submissionId: submissionId
        });
      }

      // Previous email failed -> retry sending email WITHOUT adding a duplicate row
      try {
        sendEmailNotification(visitorName, data.relationship, submissionId, istTimestamp, data);
        sheet.getRange(existingRowNumber, 4).setValue("Sent (" + istTimestamp + ")");
        return jsonResponse({
          status: "success",
          sheetSaved: true,
          emailSent: true,
          retried: true,
          message: "Email notification delivered on retry!",
          submissionId: submissionId
        });
      } catch (retryEmailErr) {
        sheet.getRange(existingRowNumber, 4).setValue("Failed: " + retryEmailErr.toString());
        return jsonResponse({
          status: "error",
          sheetSaved: true,
          emailSent: false,
          message: "Saved in Google Sheets, but Gmail delivery failed: " + retryEmailErr.toString(),
          submissionId: submissionId
        });
      }
    }

    // New submission: append one complete row
    var row = [
      submissionId,
      istDate,
      istTime,
      "Pending...",

      // Page 2: Welcome
      visitorName,
      data.relationship || "Not specified",

      // Page 3: Heart
      data.heart_firstImpression || "",
      data.heart_genuinelyLike || "",
      data.heart_madeYouSmile || "",
      data.heart_differentFromOthers || "",
      data.heart_threeWords || "",

      // Page 4: Memory Lane
      data.memory_favourite || "",
      data.memory_relive || "",
      data.memory_unexpectedlyHappy || "",
      data.memory_unforgettable || "",

      // Page 5: How You See Me
      data.see_strongestQuality || "",
      data.see_emotionalPractical || "",
      data.see_behindSmile || "",
      data.see_neverChange || "",
      data.see_oneImprovement || "",

      // Page 6: Our Relationship
      data.bond_meaning || "",
      data.bond_comfortable || "",
      data.bond_wishDidTogether || "",
      data.bond_neverLose || "",
      data.bond_alwaysWantedToTell || "",

      // Page 7: Just For Fun
      data.fun_color || "",
      data.fun_song || "",
      data.fun_movieCharacter || "",
      data.fun_nickname || "",
      data.fun_dayChoice || "",

      // Page 8: Letter
      data.letter_body || "",
      data.letter_wishes || "",
      data.letter_anythingElse || "",

      // Page 9: Status
      data.page9Status || "Completed all 9 pages"
    ];

    sheet.appendRow(row);
    var appendedRowNumber = sheet.getLastRow();
    SpreadsheetApp.flush();

    // Send compulsory Gmail notification
    try {
      sendEmailNotification(visitorName, data.relationship, submissionId, istTimestamp, data);
      sheet.getRange(appendedRowNumber, 4).setValue("Sent (" + istTimestamp + ")");
      SpreadsheetApp.flush();

      return jsonResponse({
        status: "success",
        sheetSaved: true,
        emailSent: true,
        message: "Saved to Google Sheets and sent to Gmail!",
        submissionId: submissionId
      });
    } catch (emailErr) {
      sheet.getRange(appendedRowNumber, 4).setValue("Failed: " + emailErr.toString());
      SpreadsheetApp.flush();

      return jsonResponse({
        status: "error",
        sheetSaved: true,
        emailSent: false,
        message: "Saved to Google Sheets, but Gmail delivery failed: " + emailErr.toString(),
        submissionId: submissionId
      });
    }

  } catch (error) {
    return jsonResponse({
      status: "error",
      sheetSaved: false,
      emailSent: false,
      message: error.toString()
    });
  } finally {
    lock.releaseLock();
  }
}

/**
 * Sends a clean, organized HTML email to vrama1226@gmail.com with all 9 pages
 */
function sendEmailNotification(visitorName, relationship, submissionId, timestamp, d) {
  var subject = "Chapter 19 – Birthday Surprise Response from " + visitorName + " (" + (relationship || "Friend") + ")";

  var htmlBody = "" +
    "<div style='font-family: Georgia, serif; max-width: 650px; margin: 0 auto; background: #FFF8FB; border: 2px solid #F0C4D7; border-radius: 20px; padding: 30px; color: #4A2633;'>" +
      "<div style='text-align: center; border-bottom: 2px solid #F5D0E0; padding-bottom: 20px; margin-bottom: 25px;'>" +
        "<span style='font-size: 40px;'>🎀 🎂 💌</span>" +
        "<h1 style='color: #641B3D; margin: 10px 0 5px; font-size: 26px;'>Chapter 19 — Birthday Universe</h1>" +
        "<p style='color: #8E245D; font-style: italic; margin: 0;'>Complete 9-Page Birthday Diary Submission</p>" +
      "</div>" +

      "<div style='background: #FFFFFF; border-radius: 14px; padding: 18px; margin-bottom: 20px; box-shadow: 0 4px 15px rgba(100,27,61,0.06);'>" +
        "<h3 style='color: #641B3D; margin: 0 0 10px; font-size: 16px;'>💗 Page 1 & 2 — Home & Welcome Details</h3>" +
        "<p style='margin: 4px 0;'><strong>🌸 Visitor Name:</strong> <span style='font-size: 18px; color: #BD2C69; font-weight: bold;'>" + escapeHtml(visitorName) + "</span></p>" +
        "<p style='margin: 4px 0;'><strong>💞 Relationship:</strong> " + escapeHtml(relationship || "Not specified") + "</p>" +
        "<p style='margin: 4px 0;'><strong>🕒 Submitted At:</strong> " + escapeHtml(timestamp) + "</p>" +
        "<p style='margin: 4px 0; font-size: 12px; color: #9A6B80;'><strong>🆔 Submission ID:</strong> " + escapeHtml(submissionId) + "</p>" +
      "</div>" +

      formatEmailSection("❤️ Page 3 — A Little Place in My Heart", [
        { q: "What was your first impression of me?", a: d.heart_firstImpression },
        { q: "What is one thing you genuinely like about me?", a: d.heart_genuinelyLike },
        { q: "When was the last time I made you smile?", a: d.heart_madeYouSmile },
        { q: "What makes me different from others?", a: d.heart_differentFromOthers },
        { q: "Describe me in three words:", a: d.heart_threeWords }
      ]) +

      formatEmailSection("📸 Page 4 — Our Little Collection of Memories", [
        { q: "What is your favourite memory with me?", a: d.memory_favourite },
        { q: "Which moment would you love to relive?", a: d.memory_relive },
        { q: "Have I ever made you unexpectedly happy?", a: d.memory_unexpectedlyHappy },
        { q: "What is one unforgettable moment we shared?", a: d.memory_unforgettable }
      ]) +

      formatEmailSection("🦋 Page 5 — Tell Me How You See Me", [
        { q: "What is my strongest quality?", a: d.see_strongestQuality },
        { q: "Am I more emotional or practical?", a: d.see_emotionalPractical },
        { q: "What do you think I hide behind my smile?", a: d.see_behindSmile },
        { q: "What is something I should never change?", a: d.see_neverChange },
        { q: "What is one thing I should improve?", a: d.see_oneImprovement }
      ]) +

      formatEmailSection("💞 Page 6 — What Does Our Bond Mean to You?", [
        { q: "What does our bond mean to you?", a: d.bond_meaning },
        { q: "Do you feel comfortable being yourself around me?", a: d.bond_comfortable },
        { q: "What is one thing you wish we did together?", a: d.bond_wishDidTogether },
        { q: "What should we never lose about our bond?", a: d.bond_neverLose },
        { q: "What is something you have always wanted to tell me?", a: d.bond_alwaysWantedToTell }
      ]) +

      formatEmailSection("🎀 Page 7 — Let's Have Some Fun!", [
        { q: "Which colour represents my personality?", a: d.fun_color },
        { q: "Which song reminds you of me?", a: d.fun_song },
        { q: "If I were a movie character, who would I be?", a: d.fun_movieCharacter },
        { q: "Funny nickname:", a: d.fun_nickname },
        { q: "Choice for a day with me:", a: d.fun_dayChoice }
      ]) +

      "<div style='background: #FFFDFE; border: 2px solid #F0C4D7; border-radius: 14px; padding: 22px; margin-bottom: 22px;'>" +
        "<h3 style='color: #641B3D; margin-top: 0; border-bottom: 1px dashed #F0C4D7; padding-bottom: 8px;'>💌 Page 8 — A Letter for My 19th Birthday</h3>" +
        "<p><strong>Birthday Wishes:</strong><br><span style='color: #BD2C69; font-size: 16px;'>" + (escapeHtml(d.letter_wishes) || "<em>(None provided)</em>") + "</span></p>" +
        "<p><strong>Personal Letter:</strong></p>" +
        "<div style='background: #FFF5F9; border-left: 4px solid #BD2C69; padding: 14px; border-radius: 6px; font-style: italic; white-space: pre-wrap;'>" +
          (escapeHtml(d.letter_body) || "<em>(No letter written)</em>") +
        "</div>" +
        (d.letter_anythingElse ? ("<p style='margin-top: 15px;'><strong>Anything else:</strong><br>" + escapeHtml(d.letter_anythingElse) + "</p>") : "") +
      "</div>" +

      "<div style='text-align: center; color: #8E245D; font-size: 13px; margin-top: 25px; padding-top: 15px; border-top: 1px solid #F5D0E0;'>" +
        "🌷 Page 9 Status: " + escapeHtml(d.page9Status || "Completed all 9 pages") + "<br>" +
        "Chapter 19 — Birthday Universe (December 5, 2026) • Saved to Google Sheet: " + escapeHtml(SPREADSHEET_NAME) + " (" + escapeHtml(SHEET_NAME) + ")" +
      "</div>" +
    "</div>";

  MailApp.sendEmail({
    to: "vrama1226@gmail.com",
    subject: subject,
    body: "You received a new Chapter 19 submission from " + visitorName,
    htmlBody: htmlBody,
    name: "Chapter 19 Birthday Universe"
  });
}

function formatEmailSection(title, qas) {
  var html = "<div style='background: #FFFFFF; border-radius: 14px; padding: 18px; margin-bottom: 18px; box-shadow: 0 3px 12px rgba(100,27,61,0.05);'>" +
    "<h3 style='color: #641B3D; margin: 0 0 12px; font-size: 17px; border-bottom: 1px solid #FFE4EE; padding-bottom: 6px;'>" + title + "</h3>";

  for (var i = 0; i < qas.length; i++) {
    var val = escapeHtml(qas[i].a || "").trim();
    html += "<p style='margin: 8px 0 2px; font-size: 14px; font-weight: bold; color: #8E245D;'>" + qas[i].q + "</p>" +
            "<p style='margin: 0 0 10px; font-size: 15px; color: #4A2633; padding-left: 10px; border-left: 2px solid #F8CEDB;'>" + (val ? val : "<span style='color: #999; font-style: italic;'>No answer</span>") + "</p>";
  }
  html += "</div>";
  return html;
}

function escapeHtml(text) {
  if (!text) return "";
  return String(text)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

function doGet(e) {
  return ContentService.createTextOutput("Chapter 19 Birthday Universe Backend is Active and Ready! 🌸")
    .setMimeType(ContentService.MimeType.TEXT);
}
