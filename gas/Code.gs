/**
 * ============================================================================
 * ระบบส่งแผนการจัดการเรียนรู้และบันทึกข้อความขออนุมัติใช้แผน
 * โรงเรียนวัดราษฎร์บำรุง อำเภอหนองแค จังหวัดสระบุรี
 * (เชื่อมต่อ Google Sheets + Google Drive)
 * ============================================================================
 */

const SHEET_NAME = "Memos";

function setupSheets() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sheet = ss.getSheetByName(SHEET_NAME);
  if (!sheet) {
    sheet = ss.insertSheet(SHEET_NAME);
    sheet.appendRow([
      "id",
      "docNumber",
      "docDate",
      "teacherName",
      "teacherPosition",
      "department",
      "semester",
      "academicYear",
      "subjectsJson",
      "status",
      "academicApprovalJson",
      "deputyApprovalJson",
      "directorApprovalJson",
      "updatedAt"
    ]);
    sheet.getRange("A1:N1").setFontWeight("bold").setBackground("#e0f2fe");
  }
  return "สร้างตาราง Memos เรียบร้อยแล้ว";
}

function doGet(e) {
  setupSheets();
  return ContentService.createTextOutput(
    JSON.stringify({
      ok: true,
      message: "เชื่อมต่อ Google Sheets โรงเรียนวัดราษฎร์บำรุงสำเร็จ"
    })
  ).setMimeType(ContentService.MimeType.JSON);
}

function doPost(e) {
  try {
    setupSheets();
    const body = JSON.parse(e.postData.contents);
    const action = body.action;
    const payload = body.payload || {};

    if (action === "submitMemo" || action === "updateMemo") {
      const memo = payload.memo;
      upsertMemoRow(memo);
      return ContentService.createTextOutput(
        JSON.stringify({ ok: true, id: memo.id })
      ).setMimeType(ContentService.MimeType.JSON);
    }

    return ContentService.createTextOutput(
      JSON.stringify({ ok: false, error: "Unknown action" })
    ).setMimeType(ContentService.MimeType.JSON);
  } catch (err) {
    return ContentService.createTextOutput(
      JSON.stringify({ ok: false, error: err.toString() })
    ).setMimeType(ContentService.MimeType.JSON);
  }
}

function upsertMemoRow(memo) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = ss.getSheetByName(SHEET_NAME);
  const data = sheet.getDataRange().getValues();

  const rowValues = [
    memo.id,
    memo.docNumber || "",
    `${memo.docDateDay} ${memo.docDateMonth} ${memo.docDateYear}`,
    memo.teacherName || "",
    memo.teacherPosition || "",
    memo.department || "",
    memo.semester || "",
    memo.academicYear || "",
    JSON.stringify(memo.subjects || []),
    memo.status || "pending_academic",
    JSON.stringify(memo.academicApproval || null),
    JSON.stringify(memo.deputyApproval || null),
    JSON.stringify(memo.directorApproval || null),
    new Date()
  ];

  for (let i = 1; i < data.length; i++) {
    if (String(data[i][0]) === String(memo.id)) {
      sheet.getRange(i + 1, 1, 1, rowValues.length).setValues([rowValues]);
      return;
    }
  }
  sheet.appendRow(rowValues);
}
