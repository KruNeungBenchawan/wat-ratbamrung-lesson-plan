// ระบบส่งแผนการจัดการเรียนรู้ ระบบลงชื่อเข้าใช้ตามบทบาท และคลังจัดเก็บไฟล์
// โรงเรียนวัดราษฎร์บำรุง อำเภอหนองแค จังหวัดสระบุรี

let currentUser = null;
let activeTab = "home"; // home | list | create | storage | manual | settings
let activeAdminDbSubTab = "memos"; // memos | personnel | subjects | settings | logs
let activeMemoId = null;
let teacherSearchQuery = "";
let storageSearchQuery = "";
let draftSubjects = [];
let pendingLoginPersonId = null;

const THAI_DIGITS = ["๐", "๑", "๒", "๓", "๔", "๕", "๖", "๗", "๘", "๙"];
function toThaiNumber(val) {
  return String(val).replace(/[0-9]/g, (d) => THAI_DIGITS[Number(d)]);
}

let deferredPwaPrompt = null;
const CLOUD_WEB_APP_URL = "https://kruneungbenchawan.github.io/wat-ratbamrung-lesson-plan/";
const DEFAULT_LAN_URL = "http://192.168.1.5:8080";

// รูปตราครุฑราชการจากไฟล์บันทึกข้อความต้นฉบับ (ขนาดมาตรฐานราชการ 1.5 ซม.)
const GARUDA_SVG = `<img src="img/garuda.jpg" alt="ตราครุฑ" class="w-[16mm] h-auto object-contain select-none" />`;

document.addEventListener("DOMContentLoaded", () => {
  DataStore.init();
  currentUser = DataStore.data.personnel.find((p) => p.id === "P08") || DataStore.data.personnel[0];
  resetDraftSubjects();
  switchTab("home");
  initPwaAndMultiDevice();
});

// ============================================================================
// ระบบรองรับการเข้าใช้งานจากทุกอุปกรณ์ (PWA & QR Code Multi-Device Center)
// ============================================================================
function initPwaAndMultiDevice() {
  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.register("sw.js").catch(() => {});
  }
  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    deferredPwaPrompt = e;
  });
}

async function triggerPwaInstall() {
  if (deferredPwaPrompt) {
    deferredPwaPrompt.prompt();
    const { outcome } = await deferredPwaPrompt.userChoice;
    if (outcome === "accepted") {
      showToast("ติดตั้งเว็บแอปลงบนอุปกรณ์เรียบร้อยแล้ว!", "success");
    }
    deferredPwaPrompt = null;
  } else {
    openMultiDeviceModal();
    showToast("สามารถสแกน QR Code หรือกดเมนู 'เพิ่มไปยังหน้าจอโฮม (Add to Home Screen)' บนเบราว์เซอร์ได้ทันที", "info");
  }
}

function openMultiDeviceModal() {
  const modal = document.getElementById("multiDeviceModal");
  if (!modal) return;
  modal.classList.remove("hidden");
  renderMultiDeviceQrCodes();
}

function closeMultiDeviceModal() {
  const modal = document.getElementById("multiDeviceModal");
  if (modal) modal.classList.add("hidden");
}

function renderMultiDeviceQrCodes() {
  const cloudBox = document.getElementById("cloudQrCodeContainer");
  const lanBox = document.getElementById("lanQrCodeContainer");
  const cloudInput = document.getElementById("cloudWebAppUrlInput");
  const lanInput = document.getElementById("lanWebAppUrlInput");

  const cloudUrl = cloudInput ? cloudInput.value : CLOUD_WEB_APP_URL;
  const lanUrl = lanInput ? lanInput.value : DEFAULT_LAN_URL;

  if (cloudBox) {
    cloudBox.innerHTML = "";
    if (typeof QRCode !== "undefined") {
      new QRCode(cloudBox, {
        text: cloudUrl,
        width: 148,
        height: 148,
        colorDark: "#1e1b4b",
        colorLight: "#ffffff",
        correctLevel: QRCode.CorrectLevel.M
      });
    } else {
      cloudBox.innerHTML = `<div class="p-4 text-xs text-indigo-700 font-mono">${cloudUrl}</div>`;
    }
  }

  if (lanBox) {
    lanBox.innerHTML = "";
    if (typeof QRCode !== "undefined") {
      new QRCode(lanBox, {
        text: lanUrl,
        width: 148,
        height: 148,
        colorDark: "#064e3b",
        colorLight: "#ffffff",
        correctLevel: QRCode.CorrectLevel.M
      });
    } else {
      lanBox.innerHTML = `<div class="p-4 text-xs text-emerald-700 font-mono">${lanUrl}</div>`;
    }
  }
}

function copyUrlText(inputId, toastMsg) {
  const input = document.getElementById(inputId);
  if (!input) return;
  input.select();
  input.setSelectionRange(0, 99999);
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(input.value).then(() => {
      showToast(toastMsg || "คัดลอกลิงก์เรียบร้อยแล้ว!", "success");
    });
  } else {
    document.execCommand("copy");
    showToast(toastMsg || "คัดลอกลิงก์เรียบร้อยแล้ว!", "success");
  }
}

// ============================================================================
// ระบบลงชื่อเข้าใช้งานตามบทบาทผู้ใช้งาน (Role-Based Login System)
// ============================================================================
function openLoginModal(preselectPersonId = null, nextAction = null) {
  const modal = document.getElementById("loginModal");
  if (!modal) return;

  pendingLoginPersonId = { id: preselectPersonId, nextAction };

  const select = document.getElementById("loginPersonSelect");
  const personnel = DataStore.data.personnel || [];
  const targetId = preselectPersonId || (currentUser ? currentUser.id : "P08");

  select.innerHTML = personnel
    .map(
      (p) =>
        `<option value="${p.id}" ${p.id === targetId ? "selected" : ""}>
          [ลำดับที่ ${toThaiNumber(p.order)}] ${p.name} — ${p.roleBadge}
        </option>`
    )
    .join("");

  updateLoginRolePreview(targetId);
  modal.classList.remove("hidden");
}

function closeLoginModal() {
  const modal = document.getElementById("loginModal");
  if (modal) modal.classList.add("hidden");
}

function updateLoginRolePreview(personId) {
  const p = DataStore.data.personnel.find((x) => x.id === personId);
  if (!p) return;
  const box = document.getElementById("loginRolePermissionInfo");
  if (!box) return;

  let permDesc = "อัปโหลดไฟล์แผนการสอนรายวิชา, สร้างบันทึกข้อความขออนุมัติใช้แผน, และเปิดดูเอกสารในคลังไฟล์";
  if (p.role === "director") {
    permDesc = "สิทธิ์ผู้อำนวยการสถานศึกษา: เปิดดูเอกสารแผนการสอนทุกวิชา และลงนามเห็นชอบให้ใช้แผนการจัดการเรียนรู้ (ขั้นที่ ๓)";
  } else if (p.role === "deputy") {
    permDesc = "สิทธิ์รองผู้อำนวยการสถานศึกษา: เปิดดูเอกสารแผนการสอนทุกวิชา และลงนามพิจารณาอนุมัติแผนการสอน (ขั้นที่ ๒)";
  } else if (p.role === "academic_teacher") {
    permDesc = "สิทธิ์หัวหน้าฝ่ายงานบริหารวิชาการ & ครูผู้สอน & ผู้ดูแลระบบ: ส่งแผนการสอน, พิจารณาอนุมัติขั้นที่ ๑ (ฝ่ายวิชาการ), และจัดการฐานข้อมูลทั้งหมด";
  }

  box.innerHTML = `
    <div class="font-bold text-indigo-900">${p.name} (${p.position})</div>
    <div class="text-xs text-indigo-700 mt-0.5">${p.roleBadge}</div>
    <div class="text-xs text-slate-600 mt-1">${permDesc}</div>
  `;

  const pinInput = document.getElementById("loginPinInput");
  const pinHint = document.getElementById("loginPinHint");
  const isFirstLogin = !p.pinChanged && (p.pin || "1234") === "1234";
  if (pinInput) {
    pinInput.value = "";
    pinInput.placeholder = isFirstLogin ? "เข้าใช้ครั้งแรก กรอก 1234" : "กรอกรหัสผ่านส่วนตัว...";
  }
  if (pinHint) {
    pinHint.innerHTML = isFirstLogin
      ? `<span class="text-amber-700 font-medium"><i class="fa-solid fa-key mr-1"></i>เข้าใช้งานครั้งแรก: กรอกรหัสเริ่มต้น <code>1234</code> จากนั้นระบบจะให้ตั้งรหัสผ่านใหม่</span>`
      : `<span class="text-emerald-700 font-medium"><i class="fa-solid fa-shield-halved mr-1"></i>บัญชีนี้เปลี่ยนรหัสผ่านแล้ว กรุณากรอกรหัสผ่านส่วนตัวของคุณ</span>`;
  }
}

let pendingPinChangeAction = null;

function openChangePinModal(user, nextAction = null) {
  pendingPinChangeAction = nextAction;
  const modal = document.getElementById("changePinModal");
  if (!modal) return;
  const sub = document.getElementById("changePinUserSubtitle");
  if (sub) sub.textContent = `${user.name} (${user.roleBadge})`;
  const newPinEl = document.getElementById("newPinInput");
  const confirmEl = document.getElementById("confirmNewPinInput");
  if (newPinEl) newPinEl.value = "";
  if (confirmEl) confirmEl.value = "";
  modal.classList.remove("hidden");
  if (newPinEl) setTimeout(() => newPinEl.focus(), 50);
}

function cancelFirstTimePinChange() {
  const modal = document.getElementById("changePinModal");
  if (modal) modal.classList.add("hidden");
  currentUser = null;
  pendingPinChangeAction = null;
  renderAll();
  showToast("ยกเลิกการเปลี่ยนรหัสผ่าน กรุณาลงชื่อเข้าใช้ใหม่อีกครั้ง", "info");
}

function handleChangePinSubmit(event) {
  event.preventDefault();
  if (!currentUser) return;
  const newPin = document.getElementById("newPinInput").value.trim();
  const confirmPin = document.getElementById("confirmNewPinInput").value.trim();

  if (newPin.length < 4) {
    showToast("รหัสผ่านใหม่ต้องมีอย่างน้อย 4 ตัวอักษรหรือตัวเลข", "error");
    return;
  }
  if (newPin === "1234") {
    showToast("กรุณาตั้งรหัสผ่านใหม่ที่ไม่ซ้ำกับรหัสเริ่มต้น 1234", "error");
    return;
  }
  if (newPin !== confirmPin) {
    showToast("รหัสผ่านใหม่ทั้งสองช่องไม่ตรงกัน", "error");
    return;
  }

  currentUser.pin = newPin;
  currentUser.pinChanged = true;
  DataStore.addLog(currentUser.name, "CHANGE_PIN", "เปลี่ยนรหัสผ่านส่วนตัวหลังเข้าใช้งานครั้งแรก");
  DataStore.saveLocal();

  const modal = document.getElementById("changePinModal");
  if (modal) modal.classList.add("hidden");

  completeLoginNavigation(currentUser, pendingPinChangeAction);
  pendingPinChangeAction = null;
  showToast("บันทึกรหัสผ่านใหม่เรียบร้อยแล้ว! ครั้งถัดไปใช้รหัสผ่านนี้เข้าสู่ระบบ", "success");
}

function completeLoginNavigation(user, nextAction) {
  const nameInput = document.getElementById("memoTeacherName");
  const posInput = document.getElementById("memoTeacherPosition");
  if (nameInput) nameInput.value = user.name;
  if (posInput) posInput.value = user.position;

  if (nextAction === "create") {
    switchTab("create");
  } else if (nextAction === "list") {
    switchTab("list");
  } else {
    renderAll();
  }
}

function handleLoginSubmit(event) {
  event.preventDefault();
  const personId = document.getElementById("loginPersonSelect").value;
  const pin = document.getElementById("loginPinInput").value.trim();
  const user = DataStore.data.personnel.find((x) => x.id === personId);
  if (!user) return;

  const expectedPin = user.pin || "1234";
  if (pin !== expectedPin) {
    const errMsg =
      !user.pinChanged && expectedPin === "1234"
        ? "รหัสผ่าน (PIN) ไม่ถูกต้อง (เข้าใช้ครั้งแรกกรอก 1234)"
        : "รหัสผ่าน (PIN) ไม่ถูกต้อง กรุณาลองใหม่อีกครั้ง";
    showToast(errMsg, "error");
    return;
  }

  currentUser = user;
  DataStore.addLog(user.name, "USER_LOGIN", `ลงชื่อเข้าใช้งานในบทบาท: ${user.roleBadge}`);
  closeLoginModal();

  const nextAction = pendingLoginPersonId ? pendingLoginPersonId.nextAction : null;

  // บังคับเปลี่ยนรหัสผ่านเมื่อเข้าใช้งานครั้งแรกด้วยรหัสเริ่มต้น 1234
  if (!user.pinChanged && expectedPin === "1234") {
    openChangePinModal(user, nextAction);
    return;
  }

  completeLoginNavigation(user, nextAction);
  showToast(`ลงชื่อเข้าใช้สำเร็จ: ${user.name} (${user.roleBadge})`, "success");
}

function quickLoginAs(personId, targetTab = null) {
  const user = DataStore.data.personnel.find((x) => x.id === personId);
  if (!user) return;
  currentUser = user;
  DataStore.addLog(user.name, "USER_LOGIN", `สลับบัญชีผู้ใช้งานเป็น: ${user.roleBadge}`);

  const nameInput = document.getElementById("memoTeacherName");
  const posInput = document.getElementById("memoTeacherPosition");
  if (nameInput) nameInput.value = user.name;
  if (posInput) posInput.value = user.position;

  if (targetTab) {
    switchTab(targetTab);
  } else {
    renderAll();
  }
  showToast(`เข้าสู่ระบบในฐานะ: ${user.name} (${user.roleBadge})`, "success");
}

function loginAsTeacherAndCreate(personId) {
  openLoginModal(personId, "create");
}

function loginAndOpenMemoList(personId, memoId = null) {
  if (memoId) activeMemoId = memoId;
  openLoginModal(personId, "list");
}

function switchTab(tab) {
  activeTab = tab;
  ["home", "list", "create", "storage", "manual", "settings"].forEach((t) => {
    const view = document.getElementById(`view-${t}`);
    if (view) view.classList.toggle("hidden", t !== tab);
    const btn = document.getElementById(`tab-btn-${t}`);
    if (btn) {
      btn.className =
        t === tab
          ? "px-3.5 py-2 rounded-xl font-medium text-xs sm:text-sm bg-indigo-600 text-white shadow-sm transition flex items-center gap-1.5"
          : "px-3.5 py-2 rounded-xl font-medium text-xs sm:text-sm text-slate-600 hover:bg-slate-100 transition flex items-center gap-1.5";
    }
    const mobBtn = document.getElementById(`mob-nav-${t}`);
    if (mobBtn) {
      mobBtn.className =
        t === tab
          ? "flex flex-col items-center justify-center gap-1 text-[11px] font-bold text-indigo-600"
          : "flex flex-col items-center justify-center gap-1 text-[11px] font-medium text-slate-500";
    }
  });
  window.scrollTo({ top: 0, behavior: "smooth" });
  renderAll();
}

function renderAll() {
  if (currentUser) {
    document.getElementById("currentRoleBadge").textContent = `${currentUser.name} — ${currentUser.roleBadge}`;
    const disp = document.getElementById("currentUserNameDisplay");
    if (disp) disp.textContent = `${currentUser.name} (${currentUser.position})`;
  }

  renderHomePortal();
  renderSubmissionsList();
  renderOfficialMemoPreview(activeMemoId);
  renderCreateForm();
  renderFileStorageView();
  renderAdminDatabaseView();
}

// ============================================================================
// 1. หน้าแรกเข้าใช้งานของครูผู้สอนและผู้บริหาร (Home Portal)
// ============================================================================
function renderHomePortal() {
  const personnel = DataStore.data.personnel || [];
  const submissions = DataStore.data.submissions || [];
  const storageFiles = DataStore.data.storageFiles || [];

  const totalPersonnel = personnel.length;
  const teachersOnly = personnel.filter((p) => p.order >= 3);
  const submittedTeachersCount = new Set(submissions.map((s) => s.teacherName)).size;

  const elStatTotal = document.getElementById("homeStatPersonnel");
  if (elStatTotal) {
    elStatTotal.textContent = `${totalPersonnel} ท่าน`;
    document.getElementById("homeStatMemos").textContent = `${submissions.length} ฉบับ`;
    document.getElementById("homeStatApproved").textContent = `${storageFiles.length} ไฟล์`;
    document.getElementById("homeStatSubmittedTeachers").textContent = `${submittedTeachersCount} / ${teachersOnly.length} ท่าน`;
  }

  const q = teacherSearchQuery.trim().toLowerCase();
  const filteredTeachers = personnel.filter((p) => {
    if (!q) return true;
    return (
      p.name.toLowerCase().includes(q) ||
      p.position.toLowerCase().includes(q) ||
      String(p.order).includes(q)
    );
  });

  const grid = document.getElementById("homeTeacherCardsGrid");
  if (!grid) return;

  grid.innerHTML = filteredTeachers
    .map((person) => {
      const myMemos = submissions.filter((m) => m.teacherName === person.name);
      const hasSubmitted = myMemos.length > 0;
      const isApproved = myMemos.some((m) => m.status === "approved_all");
      const isCurrentUser = currentUser && currentUser.id === person.id;

      let roleColor = "bg-indigo-100 text-indigo-700";
      if (person.role === "director") roleColor = "bg-purple-100 text-purple-700";
      else if (person.role === "deputy") roleColor = "bg-sky-100 text-sky-700";
      else if (person.role === "academic_teacher") roleColor = "bg-emerald-100 text-emerald-700";

      return `
        <div class="bg-white rounded-2xl border ${
          isCurrentUser ? "border-indigo-500 ring-2 ring-indigo-500/20" : "border-slate-200 hover:border-indigo-300"
        } p-4 shadow-sm hover:shadow-md transition flex flex-col justify-between">
          <div>
            <div class="flex items-start justify-between gap-2">
              <div class="flex items-center gap-3">
                <div class="w-11 h-11 rounded-2xl ${roleColor} font-heading font-bold text-sm flex items-center justify-center shrink-0">
                  ${person.avatar || toThaiNumber(person.order)}
                </div>
                <div>
                  <span class="text-[11px] font-semibold text-slate-400">ลำดับที่ ${toThaiNumber(person.order)} ${
                    isCurrentUser ? "• <span class='text-indigo-600 font-bold'>กำลังใช้งาน</span>" : ""
                  }</span>
                  <h4 class="font-heading font-bold text-slate-900 text-sm sm:text-base leading-snug">
                    ${person.name}
                  </h4>
                  <p class="text-xs text-slate-500">${person.position}</p>
                </div>
              </div>
              <div>
                ${
                  hasSubmitted
                    ? isApproved
                      ? `<span class="px-2 py-0.5 rounded-full text-[11px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-200">
                          ✓ อนุมัติแล้ว (${myMemos.length})
                         </span>`
                      : `<span class="px-2 py-0.5 rounded-full text-[11px] font-bold bg-amber-100 text-amber-800 border border-amber-200">
                          ส่งแล้ว (${myMemos.length} ฉบับ)
                         </span>`
                    : person.order <= 2
                    ? `<span class="px-2 py-0.5 rounded-full text-[11px] font-bold bg-indigo-50 text-indigo-700 border border-indigo-200">
                        ผู้บริหาร
                       </span>`
                    : `<span class="px-2 py-0.5 rounded-full text-[11px] font-medium bg-slate-100 text-slate-500">
                        รอส่งแผน
                       </span>`
                }
              </div>
            </div>
          </div>

          <div class="mt-4 pt-3 border-t border-slate-100 flex items-center gap-2">
            ${
              person.order <= 2
                ? `<button
                    onclick="loginAndOpenMemoList('${person.id}')"
                    class="w-full py-2 px-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold transition flex items-center justify-center gap-1.5"
                  >
                    <i class="fa-solid fa-key"></i> ลงชื่อเข้าใช้อนุมัติแผน
                  </button>`
                : `<button
                    onclick="loginAsTeacherAndCreate('${person.id}')"
                    class="flex-1 py-2 px-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold transition flex items-center justify-center gap-1.5"
                  >
                    <i class="fa-solid fa-right-to-bracket"></i> ลงชื่อเข้าส่งแผน
                  </button>
                  <button
                    onclick="loginAndOpenMemoList('${person.id}')"
                    class="py-2 px-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-medium transition"
                    title="ดูบันทึกข้อความ"
                  >
                    <i class="fa-regular fa-file-lines mr-1"></i>ดูบันทึกฯ
                  </button>`
            }
          </div>
        </div>
      `;
    })
    .join("");
}

// ============================================================================
// 2. แสดงรายการส่งแผนและสถานะการอนุมัติ 3 ระดับ
// ============================================================================
function renderSubmissionsList() {
  const list = DataStore.data.submissions;
  const container = document.getElementById("submissionsListContainer");
  if (!container) return;

  if (list.length === 0) {
    container.innerHTML = `
      <div class="bg-white rounded-2xl border border-dashed border-slate-300 p-8 text-center space-y-3">
        <div class="w-12 h-12 rounded-2xl bg-indigo-50 text-indigo-600 flex items-center justify-center text-xl mx-auto">
          <i class="fa-regular fa-folder-open"></i>
        </div>
        <div>
          <h4 class="font-heading font-bold text-sm text-slate-800">ยังไม่มีรายการส่งแผนการสอนในระบบ</h4>
          <p class="text-xs text-slate-500 mt-1">ลบงานตัวอย่างออกเรียบร้อยแล้ว ครูผู้สอนสามารถเริ่มอัปโหลดไฟล์แผนรายวิชาและสร้างบันทึกข้อความขออนุมัติใช้แผนได้ทันที</p>
        </div>
        <button
          onclick="switchTab('create')"
          class="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold shadow-sm transition inline-flex items-center gap-1.5"
        >
          <i class="fa-solid fa-cloud-arrow-up"></i> + ส่งแผนการสอนรายวิชาแรก
        </button>
      </div>
    `;
    return;
  }

  container.innerHTML = list
    .map((item) => {
      const isSelected = item.id === activeMemoId;
      const step1Done = item.academicApproval && item.academicApproval.decision === "approved";
      const step2Done = item.deputyApproval && item.deputyApproval.decision === "approved";
      const step3Done = item.directorApproval && item.directorApproval.decision === "approved";

      const totalFiles = item.subjects.reduce((acc, s) => acc + (s.files ? s.files.length : 0), 0);

      return `
        <div
          onclick="selectMemo('${item.id}')"
          class="cursor-pointer rounded-2xl border p-4 transition ${
            isSelected
              ? "bg-indigo-50/70 border-indigo-500 ring-2 ring-indigo-500/20"
              : "bg-white border-slate-200 hover:border-indigo-300"
          }"
        >
          <div class="flex items-start justify-between gap-2">
            <div>
              <div class="flex items-center gap-2">
                <span class="text-xs font-bold px-2 py-0.5 rounded bg-indigo-100 text-indigo-800">
                  ที่ ${item.docNumber || "-/๒๕๖๙"}
                </span>
                <span class="text-xs text-slate-500">
                  วันที่ ${item.docDateDay} ${item.docDateMonth} ${item.docDateYear}
                </span>
              </div>
              <h3 class="font-heading font-bold text-slate-900 text-base mt-1.5">
                ${item.teacherName} (กลุ่มสาระฯ ${item.department})
              </h3>
              <p class="text-xs text-slate-600">
                ภาคเรียนที่ ${item.semester} ปีการศึกษา ${item.academicYear} • รวม ${item.subjects.length} รายวิชา (${totalFiles} ไฟล์แนบ)
              </p>
            </div>
            <div>
              ${renderOverallStatusBadge(item.status)}
            </div>
          </div>

          <!-- รายการวิชาและปุ่มเปิดดูเอกสารที่อัปโหลด -->
          <div class="mt-3 space-y-1.5 bg-slate-50 p-3 rounded-xl border border-slate-200/80 text-xs">
            ${item.subjects
              .map(
                (sub, idx) => `
              <div>
                <div class="font-semibold text-slate-800">
                  ${toThaiNumber(idx + 1)}. ${sub.subjectName}
                  <span class="font-normal text-slate-500">(${sub.gradeLines.join(", ")})</span>
                </div>
                <div class="flex flex-wrap gap-1.5 mt-1 pl-4">
                  ${(sub.files || [])
                    .map(
                      (f) => `
                    <div class="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-white border border-indigo-200 shadow-sm">
                      <button
                        type="button"
                        onclick="event.stopPropagation(); openDocumentViewer('${f.name}', '${f.size || ""}', '${f.url || "#"}')"
                        class="inline-flex items-center gap-1 text-indigo-700 hover:underline font-medium"
                      >
                        <i class="fa-regular fa-eye"></i>
                        <span>ดูเอกสาร: ${f.name}</span>
                        <span class="opacity-70">(${f.size || ""})</span>
                      </button>
                      <button
                        type="button"
                        onclick="event.stopPropagation(); openEditFileByMeta('${f.name}', '${f.url || ""}')"
                        class="ml-1 px-1.5 py-0.5 rounded bg-amber-50 hover:bg-amber-100 text-amber-700 text-[11px] font-semibold"
                        title="แก้ไขไฟล์"
                      >
                        <i class="fa-solid fa-pen-to-square"></i> แก้ไข
                      </button>
                      <button
                        type="button"
                        onclick="event.stopPropagation(); deleteFileByMeta('${f.name}', '${f.url || ""}')"
                        class="px-1.5 py-0.5 rounded bg-rose-50 hover:bg-rose-100 text-rose-600 text-[11px] font-semibold"
                        title="ลบไฟล์"
                      >
                        <i class="fa-regular fa-trash-can"></i> ลบ
                      </button>
                    </div>
                  `
                    )
                    .join("")}
                </div>
              </div>
            `
              )
              .join("")}
          </div>

          <div class="grid grid-cols-3 gap-2 mt-3 pt-3 border-t border-slate-200/70 text-[11px]">
            <div class="p-2 rounded-lg border ${
              step1Done ? "bg-emerald-50 border-emerald-200 text-emerald-800" : "bg-amber-50 border-amber-200 text-amber-800"
            }">
              <div class="font-bold">๑. ฝ่ายวิชาการ</div>
              <div>${step1Done ? "✓ อนุมัติแล้ว" : "⏳ รออนุมัติ"}</div>
            </div>
            <div class="p-2 rounded-lg border ${
              step2Done ? "bg-emerald-50 border-emerald-200 text-emerald-800" : "bg-slate-50 border-slate-200 text-slate-600"
            }">
              <div class="font-bold">๒. รองผู้อำนวยการ</div>
              <div>${step2Done ? "✓ อนุมัติแล้ว" : "⏳ รออนุมัติ"}</div>
            </div>
            <div class="p-2 rounded-lg border ${
              step3Done ? "bg-emerald-50 border-emerald-200 text-emerald-800" : "bg-slate-50 border-slate-200 text-slate-600"
            }">
              <div class="font-bold">๓. ผู้อำนวยการโรงเรียน</div>
              <div>${step3Done ? "✓ เห็นชอบ/อนุมัติแล้ว" : "⏳ รอลงความเห็น"}</div>
            </div>
          </div>
        </div>
      `;
    })
    .join("");
}

function renderOverallStatusBadge(status) {
  if (status === "approved_all") {
    return `<span class="px-2.5 py-1 rounded-full text-xs font-bold bg-emerald-100 text-emerald-800 border border-emerald-300">
      <i class="fa-solid fa-circle-check mr-1"></i>ผอ.เห็นชอบอนุมัติใช้แผนแล้ว
    </span>`;
  }
  if (status === "pending_academic") {
    return `<span class="px-2.5 py-1 rounded-full text-xs font-bold bg-amber-100 text-amber-800 border border-amber-300">
      รอหัวหน้าฝ่ายวิชาการอนุมัติ
    </span>`;
  }
  if (status === "pending_deputy") {
    return `<span class="px-2.5 py-1 rounded-full text-xs font-bold bg-sky-100 text-sky-800 border border-sky-300">
      รอรองผู้อำนวยการอนุมัติ
    </span>`;
  }
  if (status === "pending_director") {
    return `<span class="px-2.5 py-1 rounded-full text-xs font-bold bg-purple-100 text-purple-800 border border-purple-300">
      รอผู้อำนวยการโรงเรียนเห็นชอบ
    </span>`;
  }
  return `<span class="px-2.5 py-1 rounded-full text-xs font-bold bg-rose-100 text-rose-800 border border-rose-300">
    ไม่อนุมัติ / แก้ไข
  </span>`;
}

function selectMemo(memoId) {
  activeMemoId = memoId;
  renderSubmissionsList();
  renderOfficialMemoPreview(memoId);
}

// ============================================================================
// 3. แสดงแบบฟอร์ม "บันทึกข้อความขออนุมัติใช้แผนการจัดการเรียนรู้"
// ============================================================================
function renderOfficialMemoPreview(memoId) {
  const s = DataStore.data.settings;
  const paperContainer = document.getElementById("print-memo-area");
  const bar = document.getElementById("approvalActionPanel");
  const memo = DataStore.data.submissions.find((m) => m.id === memoId) || DataStore.data.submissions[0];

  if (!memo) {
    if (bar) {
      bar.innerHTML = `
        <div class="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm flex flex-wrap items-center justify-between gap-3">
          <div>
            <span class="text-xs font-bold text-emerald-600">
              <i class="fa-solid fa-circle-check mr-1"></i>แบบฟอร์มมาตรฐานบันทึกข้อความราชการพร้อมใช้งาน
            </span>
            <h3 class="font-heading font-bold text-sm text-slate-800">
              ขณะนี้ยังไม่มีรายการส่งแผน (แสดงตัวอย่างแบบฟอร์มบันทึกข้อความเปล่าของโรงเรียนวัดราษฎร์บำรุง)
            </h3>
          </div>
          <div class="flex items-center gap-2">
            <button
              onclick="switchTab('create')"
              class="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold shadow-sm transition"
            >
              + สร้างบันทึกข้อความขอใช้แผน
            </button>
            <button
              onclick="window.print()"
              class="px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold shadow-sm transition"
            >
              <i class="fa-solid fa-print mr-1"></i>พิมพ์แบบฟอร์มเปล่า A4
            </button>
          </div>
        </div>
      `;
    }
    if (paperContainer) {
      paperContainer.innerHTML = `
        <div class="relative flex items-end justify-center mb-3">
          <div class="absolute left-0 top-0">${GARUDA_SVG}</div>
          <h1 class="text-[26px] font-bold tracking-wide text-black pt-5">บันทึกข้อความ</h1>
        </div>
        <div class="space-y-1 text-[15px] text-black">
          <div><span class="font-bold">ส่วนราชการ</span><span class="ml-3">${s.schoolHeaderFull}</span></div>
          <div class="flex items-center justify-between">
            <div><span class="font-bold">ที่</span><span class="ml-8">........ / ${s.academicYear}</span></div>
            <div class="mr-14"><span class="font-bold">วันที่</span><span class="ml-3">........ เดือน ........................ พ.ศ. ${s.academicYear}</span></div>
          </div>
          <div class="memo-line-border pb-1.5"><span class="font-bold">เรื่อง</span><span class="ml-4 font-bold">ขออนุมัติใช้แผนการจัดการเรียนรู้</span></div>
        </div>
        <div class="mt-3 text-[15px] text-black">
          <p>เรียน ผู้อำนวยการ${s.schoolName}</p>
          <p class="indent-12 mt-1.5 text-left">
            ตามที่ข้าพเจ้า ...................................................... ตำแหน่ง ........................ กลุ่มสาระการเรียนรู้....................................
            ได้รับมอบหมายให้ปฏิบัติงานสอน ในภาคเรียนที่ ........ ปีการศึกษา ${s.academicYear} ดังนี้
          </p>
          <div class="pl-12 my-2 space-y-1.5">
            <div>
              <div>๑. รายวิชา............................................................</div>
              <div class="pl-5">ชั้น............................................................</div>
            </div>
            <div>
              <div>๒. รายวิชา............................................................</div>
              <div class="pl-5">ชั้น............................................................</div>
            </div>
          </div>
          <p class="indent-12 text-left">
            ข้าพเจ้าจึงได้วิเคราะห์ สาระและมาตรฐานการเรียนรู้ ตัวชี้วัด คำอธิบายรายวิชา โครงสร้างรายวิชา
            เพื่อจัดทำแผนการจัดการเรียนรู้ ตามหลักสูตรแกนกลางการศึกษาขั้นพื้นฐาน พุทธศักราช ๒๕๕๑ โดยจัด
            กิจกรรมการเรียนการสอนที่เน้นผู้เรียนเป็นสำคัญ ดังนั้นจึงขออนุมัติใช้แผนการจัดการเรียนรู้ดังกล่าว เพื่อใช้
            ในการจัดกิจกรรมการเรียนการสอนให้เกิดประสิทธิภาพสูงสุด และเพื่อพัฒนาคุณภาพผู้เรียนให้บรรลุ
            เป้าหมายของหลักสูตรฯ ต่อไป
          </p>
          <p class="indent-12 mt-1">จึงเรียนมาเพื่อโปรดพิจารณาอนุมัติ</p>
          <div class="mt-5 ml-44 text-center">
            <div class="text-left pl-6">ลงชื่อ ......................................................</div>
            <div class="mt-1">(......................................................)</div>
            <div>ตำแหน่ง ............................................</div>
          </div>
        </div>
        <div class="mt-4 text-[15px] text-black">
          <div class="font-bold mb-1.5">ผลการพิจารณาอนุมัติ</div>
          <table class="memo-approval-table">
            <tr>
              <td class="w-1/2">
                <div class="flex flex-wrap items-center gap-3">
                  <span><span class="memo-checkbox"></span>อนุมัติ</span>
                  <span><span class="memo-checkbox"></span>ไม่อนุมัติ</span>
                  <span><span class="memo-checkbox"></span>อื่น ๆ ...................</span>
                </div>
                <div class="mt-5">ลงชื่อ ......................................................</div>
                <div class="text-center mt-2">
                  <div>(${s.academicHeadName})</div>
                  <div>${s.academicHeadPosition}</div>
                </div>
              </td>
              <td class="w-1/2">
                <div class="flex flex-wrap items-center gap-3">
                  <span><span class="memo-checkbox"></span>อนุมัติ</span>
                  <span><span class="memo-checkbox"></span>ไม่อนุมัติ</span>
                  <span><span class="memo-checkbox"></span>อื่น ๆ ...................</span>
                </div>
                <div class="mt-5">ลงชื่อ ......................................................</div>
                <div class="text-center mt-2">
                  <div>(${s.deputyDirectorName})</div>
                  <div>${s.deputyDirectorPosition}</div>
                </div>
              </td>
            </tr>
            <tr>
              <td colspan="2">
                <div class="font-bold mb-1.5">ความคิดเห็นผู้อำนวยการสถานศึกษา</div>
                <div class="pl-8 space-y-1">
                  <div><span class="memo-checkbox"></span> อนุมัติให้ใช้แผนการจัดการเรียนรู้โครงการสอน และแผนการวัดผลประเมินผล ได้</div>
                  <div><span class="memo-checkbox"></span> ไม่อนุมัติ เพราะ ...............................................................................................</div>
                </div>
                <div class="mt-6 ml-52 text-center">
                  <div class="text-left pl-6">ลงชื่อ ......................................................</div>
                  <div class="mt-1">(${s.directorName})</div>
                  <div>${s.directorPosition}</div>
                </div>
              </td>
            </tr>
          </table>
        </div>
      `;
    }
    return;
  }

  const acad = memo.academicApproval;
  const dep = memo.deputyApproval;
  const dir = memo.directorApproval;

  renderActionButtonsPanel(memo);
  if (!paperContainer) return;

  paperContainer.innerHTML = `
    <div class="relative flex items-end justify-center mb-3">
      <div class="absolute left-0 top-0">
        ${GARUDA_SVG}
      </div>
      <h1 class="text-[26px] font-bold tracking-wide text-black pt-5">บันทึกข้อความ</h1>
    </div>

    <div class="space-y-1 text-[15px] text-black">
      <div>
        <span class="font-bold">ส่วนราชการ</span>
        <span class="ml-3">${s.schoolHeaderFull}</span>
      </div>
      <div class="flex items-center justify-between">
        <div>
          <span class="font-bold">ที่</span>
          <span class="ml-8">${memo.docNumber || "........ / " + memo.academicYear}</span>
        </div>
        <div class="mr-14">
          <span class="font-bold">วันที่</span>
          <span class="ml-3">${memo.docDateDay} เดือน ${memo.docDateMonth} พ.ศ. ${memo.docDateYear}</span>
        </div>
      </div>
      <div class="memo-line-border pb-1.5">
        <span class="font-bold">เรื่อง</span>
        <span class="ml-4 font-bold">ขออนุมัติใช้แผนการจัดการเรียนรู้</span>
      </div>
    </div>

    <div class="mt-3 text-[15px] text-black">
      <p>เรียน ผู้อำนวยการ${s.schoolName}</p>

      <p class="indent-12 mt-1.5 text-left">
        ตามที่ข้าพเจ้า ${memo.teacherName} ตำแหน่ง ${memo.teacherPosition} กลุ่มสาระการเรียนรู้${memo.department}
        ได้รับมอบหมายให้ปฏิบัติงานสอน ในภาคเรียนที่ ${memo.semester} ปีการศึกษา ${memo.academicYear} ดังนี้
      </p>

      <div class="pl-12 my-2 space-y-1.5">
        ${memo.subjects
          .map(
            (sub, idx) => `
          <div>
            <div>${toThaiNumber(idx + 1)}. <span class="underline">${sub.subjectName}</span></div>
            ${sub.gradeLines.map((g) => `<div class="pl-5">${g}</div>`).join("")}
            <div class="no-print-in-memo pl-5 mt-1 flex flex-wrap gap-1.5">
              ${(sub.files || [])
                .map(
                  (f) => `
                <button
                  type="button"
                  onclick="openDocumentViewer('${f.name}', '${f.size || ""}', '${f.url || "#"}')"
                  class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs bg-indigo-50 text-indigo-700 border border-indigo-200 hover:bg-indigo-600 hover:text-white transition font-medium"
                >
                  <i class="fa-regular fa-eye"></i> เปิดดูไฟล์แผน: ${f.name} (${f.size || ""})
                </button>
              `
                )
                .join("")}
            </div>
          </div>
        `
          )
          .join("")}
      </div>

      <p class="indent-12 text-left">
        ข้าพเจ้าจึงได้วิเคราะห์ สาระและมาตรฐานการเรียนรู้ ตัวชี้วัด คำอธิบายรายวิชา โครงสร้างรายวิชา
        เพื่อจัดทำแผนการจัดการเรียนรู้ ตามหลักสูตรแกนกลางการศึกษาขั้นพื้นฐาน พุทธศักราช ๒๕๕๑ โดยจัด
        กิจกรรมการเรียนการสอนที่เน้นผู้เรียนเป็นสำคัญ ดังนั้นจึงขออนุมัติใช้แผนการจัดการเรียนรู้ดังกล่าว เพื่อใช้
        ในการจัดกิจกรรมการเรียนการสอนให้เกิดประสิทธิภาพสูงสุด และเพื่อพัฒนาคุณภาพผู้เรียนให้บรรลุ
        เป้าหมายของหลักสูตรฯ ต่อไป
      </p>

      <p class="indent-12 mt-1">จึงเรียนมาเพื่อโปรดพิจารณาอนุมัติ</p>

      <div class="mt-5 ml-48 text-center">
        <div>
          ลงชื่อ <span class="signature-handwriting px-3">${memo.teacherName}</span>
        </div>
        <div class="mt-0.5">(${memo.teacherName})</div>
        <div>ตำแหน่ง ${memo.teacherPosition}</div>
      </div>
    </div>

    <div class="mt-5 text-[15px] text-black">
      <div class="font-bold mb-1.5">ผลการพิจารณาอนุมัติ</div>

      <table class="memo-approval-table">
        <tr>
          <td class="w-1/2">
            <div class="flex flex-wrap items-center gap-3">
              <span>
                <span class="memo-checkbox">${acad && acad.decision === "approved" ? "✓" : ""}</span>อนุมัติ
              </span>
              <span>
                <span class="memo-checkbox">${acad && acad.decision === "rejected" ? "✓" : ""}</span>ไม่อนุมัติ
              </span>
              <span>
                <span class="memo-checkbox">${acad && acad.decision === "other" ? "✓" : ""}</span>อื่น ๆ ${
                  acad && acad.otherText ? `<span class="underline">${acad.otherText}</span>` : "..................."
                }
              </span>
            </div>

            <div class="mt-5">
              ลงชื่อ ${
                acad
                  ? `<span class="signature-handwriting px-2">${acad.signerName}</span>`
                  : "......................................................"
              }
            </div>
            <div class="text-center mt-2">
              <div>(${s.academicHeadName})</div>
              <div>${s.academicHeadPosition}</div>
            </div>
          </td>

          <td class="w-1/2">
            <div class="flex flex-wrap items-center gap-3">
              <span>
                <span class="memo-checkbox">${dep && dep.decision === "approved" ? "✓" : ""}</span>อนุมัติ
              </span>
              <span>
                <span class="memo-checkbox">${dep && dep.decision === "rejected" ? "✓" : ""}</span>ไม่อนุมัติ
              </span>
              <span>
                <span class="memo-checkbox">${dep && dep.decision === "other" ? "✓" : ""}</span>อื่น ๆ ${
                  dep && dep.otherText ? `<span class="underline">${dep.otherText}</span>` : "..................."
                }
              </span>
            </div>

            <div class="mt-5">
              ลงชื่อ ${
                dep
                  ? `<span class="signature-handwriting px-2">${dep.signerName}</span>`
                  : "......................................................"
              }
            </div>
            <div class="text-center mt-2">
              <div>(${s.deputyDirectorName})</div>
              <div>${s.deputyDirectorPosition}</div>
            </div>
          </td>
        </tr>

        <tr>
          <td colspan="2">
            <div class="font-bold mb-1.5">ความคิดเห็นผู้อำนวยการสถานศึกษา</div>
            <div class="pl-8 space-y-1">
              <div>
                <span class="memo-checkbox">${dir && dir.decision === "approved" ? "✓" : ""}</span>
                อนุมัติให้ใช้แผนการจัดการเรียนรู้โครงการสอน และแผนการวัดผลประเมินผล ได้
              </div>
              <div>
                <span class="memo-checkbox">${dir && dir.decision === "rejected" ? "✓" : ""}</span>
                ไม่อนุมัติ เพราะ ${
                  dir && dir.rejectReason
                    ? `<span class="underline">${dir.rejectReason}</span>`
                    : "..............................................................................................."
                }
              </div>
            </div>

            <div class="mt-6 ml-56 text-center">
              <div>
                ลงชื่อ ${
                  dir
                    ? `<span class="signature-handwriting px-2">${dir.signerName}</span>`
                    : "......................................................"
                }
              </div>
              <div class="mt-1">(${s.directorName})</div>
              <div>${s.directorPosition}</div>
            </div>
          </td>
        </tr>
      </table>
    </div>
  `;
}

// ============================================================================
// 4. แผงปุ่มกดอนุมัติตามสิทธิ์การลงชื่อเข้าใช้ (Role-Based Approval Control)
// ============================================================================
function renderActionButtonsPanel(memo) {
  const bar = document.getElementById("approvalActionPanel");
  if (!bar) return;

  const s = DataStore.data.settings;
  const acadDone = memo.academicApproval && memo.academicApproval.decision === "approved";
  const depDone = memo.deputyApproval && memo.deputyApproval.decision === "approved";
  const dirDone = memo.directorApproval && memo.directorApproval.decision === "approved";

  const canAcad = currentUser && currentUser.role === "academic_teacher";
  const canDep = currentUser && currentUser.role === "deputy";
  const canDir = currentUser && currentUser.role === "director";

  bar.innerHTML = `
    <div class="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm space-y-3">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <div>
          <span class="text-xs font-bold uppercase tracking-wider text-indigo-600">
            <i class="fa-solid fa-user-shield mr-1"></i>สิทธิ์ผู้ลงชื่อเข้าใช้ปัจจุบัน: ${currentUser ? currentUser.name : "-"} (${currentUser ? currentUser.roleBadge : ""})
          </span>
          <h3 class="font-heading font-bold text-sm text-slate-800">
            การลงนามอนุมัติแบ่งตามบทบาทผู้ใช้งาน (คลิกสลับบัญชีหรือกดอนุมัติในช่องที่มีสิทธิ์)
          </h3>
        </div>
        <button
          onclick="window.print()"
          class="px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold shadow-sm flex items-center gap-1.5 transition"
        >
          <i class="fa-solid fa-print"></i> พิมพ์บันทึกข้อความ A4 / บันทึก PDF
        </button>
      </div>

      <div class="grid grid-cols-1 md:grid-cols-3 gap-3">
        <!-- ขั้นที่ 1: หัวหน้าฝ่ายงานบริหารวิชาการ -->
        <div class="p-3 rounded-xl border ${
          canAcad ? "ring-2 ring-emerald-500 bg-emerald-50/50 border-emerald-300" : acadDone ? "bg-emerald-50/40 border-emerald-200" : "bg-slate-50 border-slate-200"
        }">
          <div class="text-xs font-bold text-slate-800">๑. ฝ่ายวิชาการ (${s.academicHeadName})</div>
          <div class="text-[11px] text-slate-500 mb-2">${acadDone ? "✓ ลงนามอนุมัติแล้ว" : "รอพิจารณาอนุมัติ"}</div>
          ${
            canAcad
              ? `<div class="flex gap-1.5">
                  <button onclick="handleStageApproval('${memo.id}', 'academic', 'approved')" class="flex-1 py-1.5 px-2 rounded-lg text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 text-white transition">☑ อนุมัติ</button>
                  <button onclick="handleStageApproval('${memo.id}', 'academic', 'rejected')" class="py-1.5 px-2.5 rounded-lg text-xs font-semibold bg-rose-100 hover:bg-rose-200 text-rose-700 transition">ไม่อนุมัติ</button>
                 </div>`
              : `<button onclick="openLoginModal('P08', 'list')" class="w-full py-1.5 px-2 rounded-lg text-xs font-semibold bg-white border border-slate-300 text-slate-700 hover:bg-slate-100 transition">
                  <i class="fa-solid fa-key mr-1 text-emerald-600"></i>เข้าสู่ระบบฝ่ายวิชาการเพื่ออนุมัติ
                 </button>`
          }
        </div>

        <!-- ขั้นที่ 2: รองผู้อำนวยการโรงเรียน -->
        <div class="p-3 rounded-xl border ${
          canDep ? "ring-2 ring-sky-500 bg-sky-50/50 border-sky-300" : depDone ? "bg-emerald-50/40 border-emerald-200" : "bg-slate-50 border-slate-200"
        }">
          <div class="text-xs font-bold text-slate-800">๒. รองผู้อำนวยการ (${s.deputyDirectorName})</div>
          <div class="text-[11px] text-slate-500 mb-2">${depDone ? "✓ ลงนามอนุมัติแล้ว" : "รอพิจารณาอนุมัติ"}</div>
          ${
            canDep
              ? `<div class="flex gap-1.5">
                  <button onclick="handleStageApproval('${memo.id}', 'deputy', 'approved')" class="flex-1 py-1.5 px-2 rounded-lg text-xs font-semibold bg-sky-600 hover:bg-sky-700 text-white transition">☑ อนุมัติ</button>
                  <button onclick="handleStageApproval('${memo.id}', 'deputy', 'rejected')" class="py-1.5 px-2.5 rounded-lg text-xs font-semibold bg-rose-100 hover:bg-rose-200 text-rose-700 transition">ไม่อนุมัติ</button>
                 </div>`
              : `<button onclick="openLoginModal('P02', 'list')" class="w-full py-1.5 px-2 rounded-lg text-xs font-semibold bg-white border border-slate-300 text-slate-700 hover:bg-slate-100 transition">
                  <i class="fa-solid fa-key mr-1 text-sky-600"></i>เข้าสู่ระบบรอง ผอ. เพื่ออนุมัติ
                 </button>`
          }
        </div>

        <!-- ขั้นที่ 3: ผู้อำนวยการโรงเรียน -->
        <div class="p-3 rounded-xl border ${
          canDir ? "ring-2 ring-purple-500 bg-purple-50/50 border-purple-300" : dirDone ? "bg-emerald-50/40 border-emerald-200" : "bg-slate-50 border-slate-200"
        }">
          <div class="text-xs font-bold text-slate-800">๓. ผู้อำนวยการ (${s.directorName})</div>
          <div class="text-[11px] text-slate-500 mb-2">${dirDone ? "✓ ลงนามเห็นชอบใช้แผนแล้ว" : "รอลงความเห็นชอบ"}</div>
          ${
            canDir
              ? `<div class="flex gap-1.5">
                  <button onclick="handleStageApproval('${memo.id}', 'director', 'approved')" class="flex-1 py-1.5 px-2 rounded-lg text-xs font-semibold bg-purple-600 hover:bg-purple-700 text-white transition">☑ เห็นชอบให้ใช้แผนได้</button>
                  <button onclick="handleStageApproval('${memo.id}', 'director', 'rejected')" class="py-1.5 px-2.5 rounded-lg text-xs font-semibold bg-rose-100 hover:bg-rose-200 text-rose-700 transition">ไม่อนุมัติ</button>
                 </div>`
              : `<button onclick="openLoginModal('P01', 'list')" class="w-full py-1.5 px-2 rounded-lg text-xs font-semibold bg-white border border-slate-300 text-slate-700 hover:bg-slate-100 transition">
                  <i class="fa-solid fa-key mr-1 text-purple-600"></i>เข้าสู่ระบบ ผอ. เพื่อเห็นชอบแผน
                 </button>`
          }
        </div>
      </div>
    </div>
  `;
}

async function handleStageApproval(memoId, stage, decision) {
  const memo = DataStore.data.submissions.find((m) => m.id === memoId);
  if (!memo) return;
  const s = DataStore.data.settings;
  const nowThai = toThaiNumber(new Date().toLocaleDateString("th-TH", { day: "numeric", month: "short", year: "numeric" }));

  if (stage === "academic") {
    memo.academicApproval = {
      decision,
      otherText: "",
      signerName: s.academicHeadName,
      signedAt: nowThai
    };
    memo.status = decision === "approved" ? "pending_deputy" : "rejected";
    DataStore.addLog(s.academicHeadName, "APPROVE_STAGE_1", `พิจารณาบันทึกข้อความ ${memo.docNumber}: ${decision}`);
    showToast(`หัวหน้าฝ่ายงานบริหารวิชาการ (${s.academicHeadName}) บันทึกผล: ${decision === "approved" ? "อนุมัติ" : "ไม่อนุมัติ"}`, "success");
  } else if (stage === "deputy") {
    memo.deputyApproval = {
      decision,
      otherText: "",
      signerName: s.deputyDirectorName,
      signedAt: nowThai
    };
    memo.status = decision === "approved" ? "pending_director" : "rejected";
    DataStore.addLog(s.deputyDirectorName, "APPROVE_STAGE_2", `รองผู้อำนวยการพิจารณาบันทึกข้อความ ${memo.docNumber}: ${decision}`);
    showToast(`รองผู้อำนวยการ (${s.deputyDirectorName}) บันทึกผล: ${decision === "approved" ? "อนุมัติ" : "ไม่อนุมัติ"}`, "success");
  } else if (stage === "director") {
    let rejectReason = "";
    if (decision === "rejected") {
      rejectReason = prompt("ระบุเหตุผลที่ไม่อนุมัติ:", "ขอให้ปรับปรุงโครงสร้างรายวิชาเพิ่มเติม") || "";
    }
    memo.directorApproval = {
      decision,
      rejectReason,
      signerName: s.directorName,
      signedAt: nowThai
    };
    memo.status = decision === "approved" ? "approved_all" : "rejected";
    DataStore.addLog(s.directorName, "APPROVE_STAGE_3", `ผู้อำนวยการโรงเรียนลงความเห็นบันทึกข้อความ ${memo.docNumber}: ${decision}`);
    showToast(`ผู้อำนวยการโรงเรียน (${s.directorName}) บันทึกผล: ${decision === "approved" ? "อนุมัติให้ใช้แผนการจัดการเรียนรู้ได้" : "ไม่อนุมัติ"}`, "success");
  }

  DataStore.saveLocal();
  await DataStore.callGasApi("updateMemo", { memo });
  renderAll();
}

// ============================================================================
// 5. หน้าอัปโหลดไฟล์แผนแต่ละรายวิชา และบันทึกลงคลังเก็บไฟล์
// ============================================================================
function resetDraftSubjects() {
  draftSubjects = [
    {
      subjectName: "",
      gradesText: "",
      files: []
    }
  ];
}

function onTeacherSelectInForm(personId) {
  const u = DataStore.data.personnel.find((p) => p.id === personId);
  if (!u) return;
  document.getElementById("memoTeacherName").value = u.name;
  document.getElementById("memoTeacherPosition").value = u.position;
}

function renderCreateForm() {
  const teacherSelect = document.getElementById("memoTeacherSelect");
  if (teacherSelect) {
    const teachersList = DataStore.data.personnel.filter((p) => p.order >= 3);
    teacherSelect.innerHTML = teachersList
      .map(
        (t) =>
          `<option value="${t.id}" ${currentUser && currentUser.id === t.id ? "selected" : ""}>
            ลำดับที่ ${toThaiNumber(t.order)}: ${t.name} (${t.position})
          </option>`
      )
      .join("");
  }

  const container = document.getElementById("draftSubjectsContainer");
  if (!container) return;

  container.innerHTML = draftSubjects
    .map(
      (sub, idx) => `
      <div class="p-4 rounded-2xl border border-slate-200 bg-slate-50/70 space-y-3">
        <div class="flex items-center justify-between">
          <span class="font-heading font-bold text-sm text-indigo-700">
            รายวิชาลำดับที่ ${toThaiNumber(idx + 1)}
          </span>
          ${
            draftSubjects.length > 1
              ? `<button type="button" onclick="removeDraftSubject(${idx})" class="text-xs text-rose-600 hover:underline">
                  <i class="fa-regular fa-trash-can mr-1"></i>ลบรายวิชานี้
                 </button>`
              : ""
          }
        </div>

        <div class="grid grid-cols-1 md:grid-cols-2 gap-3">
          <div>
            <label class="block text-xs font-semibold text-slate-700 mb-1">ชื่อรายวิชา *</label>
            <input
              type="text"
              value="${sub.subjectName}"
              oninput="draftSubjects[${idx}].subjectName = this.value"
              placeholder="เช่น รายวิชาภาษาไทย หรือ รายวิชาประวัติศาสตร์"
              class="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm bg-white"
              required
            />
          </div>

          <div>
            <label class="block text-xs font-semibold text-slate-700 mb-1">ระดับชั้นที่สอน (ขึ้นบรรทัดใหม่ได้ตามบันทึกข้อความ) *</label>
            <textarea
              rows="2"
              oninput="draftSubjects[${idx}].gradesText = this.value"
              placeholder="เช่น ชั้นประถมศึกษาปีที่ ๒&#10;ชั้นมัธยมศึกษาปีที่ ๑ – ๓"
              class="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm bg-white"
              required
            >${sub.gradesText}</textarea>
          </div>
        </div>

        <div class="bg-white p-3.5 rounded-xl border border-dashed border-indigo-300">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <label class="cursor-pointer inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-indigo-700 text-xs font-semibold transition">
              <i class="fa-solid fa-cloud-arrow-up"></i>
              <span>เลือกอัปโหลดไฟล์แผนการสอนของ${sub.subjectName || "รายวิชานี้"} (PDF / Word / รูปภาพ / ZIP)</span>
              <input
                type="file"
                multiple
                onchange="handleSubjectFilesSelect(${idx}, this)"
                class="hidden"
              />
            </label>
            <span class="text-xs text-slate-400">ไฟล์จะถูกจัดเก็บเข้าคลังเก็บไฟล์ของโรงเรียนอัตโนมัติ</span>
          </div>

          ${
            sub.files && sub.files.length > 0
              ? `<div class="mt-2.5 flex flex-wrap gap-2">
                  ${sub.files
                    .map(
                      (f, fIdx) => `
                    <div class="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-emerald-50 text-emerald-800 border border-emerald-200 text-xs">
                      <i class="fa-solid fa-file-circle-check text-emerald-600"></i>
                      <button type="button" onclick="openDocumentViewer('${f.name}', '${f.size}', '${f.url}')" class="hover:underline font-medium">${f.name} (${f.size})</button>
                      <button type="button" onclick="openEditFileByMeta('${f.name}', '${f.url}')" class="px-2 py-0.5 rounded-lg bg-amber-100 hover:bg-amber-200 text-amber-800 font-semibold ml-1">
                        <i class="fa-solid fa-pen-to-square mr-0.5"></i>แก้ไข
                      </button>
                      <button type="button" onclick="removeSubjectFile(${idx}, ${fIdx})" class="px-2 py-0.5 rounded-lg bg-rose-100 hover:bg-rose-200 text-rose-700 font-semibold">
                        <i class="fa-regular fa-trash-can mr-0.5"></i>ลบ
                      </button>
                    </div>
                  `
                    )
                    .join("")}
                 </div>`
              : `<p class="text-xs text-slate-400 mt-2">ยังไม่ได้เลือกไฟล์แนบสำหรับรายวิชานี้</p>`
          }
        </div>
      </div>
    `
    )
    .join("");
}

function addDraftSubject() {
  draftSubjects.push({
    subjectName: "",
    gradesText: "ชั้นมัธยมศึกษาปีที่ ๑ – ๓",
    files: []
  });
  renderCreateForm();
}

function removeDraftSubject(idx) {
  draftSubjects.splice(idx, 1);
  renderCreateForm();
}

async function handleSubjectFilesSelect(subjectIdx, inputEl) {
  const files = Array.from(inputEl.files || []);
  const ownerName = document.getElementById("memoTeacherName").value || (currentUser ? currentUser.name : "");
  const subjName = draftSubjects[subjectIdx].subjectName || "แผนการสอน";

  showToast(`กำลังอัปโหลดไฟล์เข้าสู่พื้นที่จัดเก็บไฟล์...`, "info");
  for (const file of files) {
    const savedRecord = await DataStore.uploadFileToStorage(file, ownerName, subjName);
    draftSubjects[subjectIdx].files.push({
      id: savedRecord.id,
      name: savedRecord.name,
      size: savedRecord.size,
      url: savedRecord.url
    });
  }
  renderCreateForm();
  showToast(`อัปโหลดและบันทึกไฟล์ลงคลังเก็บไฟล์จำนวน ${files.length} ไฟล์เรียบร้อยแล้ว!`, "success");
}

function removeSubjectFile(subIdx, fileIdx) {
  draftSubjects[subIdx].files.splice(fileIdx, 1);
  renderCreateForm();
}

async function submitNewMemoForm(event) {
  event.preventDefault();

  const docNumber = document.getElementById("memoDocNumber").value.trim() || "๑๔/๒๕๖๙";
  const docDateDay = document.getElementById("memoDateDay").value.trim() || "๑๒";
  const docDateMonth = document.getElementById("memoDateMonth").value.trim() || "พฤศจิกายน";
  const docDateYear = document.getElementById("memoDateYear").value.trim() || "๒๕๖๙";
  const teacherName = document.getElementById("memoTeacherName").value.trim();
  const teacherPosition = document.getElementById("memoTeacherPosition").value.trim();
  const department = document.getElementById("memoDepartment").value.trim();
  const semester = document.getElementById("memoSemester").value.trim();
  const academicYear = document.getElementById("memoAcademicYear").value.trim();

  const cleanedSubjects = draftSubjects
    .filter((s) => s.subjectName.trim() !== "")
    .map((s) => ({
      subjectName: s.subjectName.trim(),
      gradeLines: s.gradesText
        .split("\n")
        .map((line) => line.trim())
        .filter(Boolean),
      files:
        s.files && s.files.length > 0
          ? s.files.map((f) => ({ name: f.name, size: f.size, url: f.url }))
          : []
    }));

  if (cleanedSubjects.length === 0) {
    showToast("กรุณาระบุอย่างน้อย 1 รายวิชา", "error");
    return;
  }

  const newMemo = {
    id: "MEMO-2569-" + String(DataStore.data.submissions.length + 1).padStart(3, "0"),
    docNumber,
    docDateDay,
    docDateMonth,
    docDateYear,
    teacherName,
    teacherPosition,
    department,
    semester,
    academicYear,
    subjects: cleanedSubjects,
    status: "pending_academic",
    academicApproval: null,
    deputyApproval: null,
    directorApproval: null
  };

  DataStore.data.submissions.unshift(newMemo);
  DataStore.addLog(teacherName, "CREATE_MEMO", `ส่งบันทึกข้อความขออนุมัติใช้แผน ที่ ${docNumber} (${cleanedSubjects.length} รายวิชา)`);
  DataStore.saveLocal();
  await DataStore.callGasApi("submitMemo", { memo: newMemo });

  activeMemoId = newMemo.id;
  resetDraftSubjects();
  switchTab("list");
  showToast("สร้างบันทึกข้อความขออนุมัติใช้แผนการจัดการเรียนรู้และอัปโหลดไฟล์สำเร็จ!", "success");
}

// ============================================================================
// 6. พื้นที่เก็บไฟล์แผนการสอนทั้งหมด (File Storage Repository & Document Viewer)
// ============================================================================
function renderFileStorageView() {
  const files = DataStore.data.storageFiles || [];
  const countEl = document.getElementById("storageTotalCount");
  if (countEl) countEl.textContent = `${files.length} ไฟล์`;

  const q = storageSearchQuery.trim().toLowerCase();
  const filtered = files.filter((f) => {
    if (!q) return true;
    return (
      (f.name || "").toLowerCase().includes(q) ||
      (f.subjectName || "").toLowerCase().includes(q) ||
      (f.ownerName || "").toLowerCase().includes(q)
    );
  });

  const grid = document.getElementById("storageFilesGrid");
  if (!grid) return;

  if (filtered.length === 0) {
    grid.innerHTML = `
      <div class="col-span-full bg-white rounded-3xl border border-dashed border-slate-300 p-10 text-center space-y-3">
        <div class="w-14 h-14 rounded-2xl bg-indigo-50 text-indigo-600 flex items-center justify-center text-2xl mx-auto">
          <i class="fa-solid fa-folder-open"></i>
        </div>
        <div>
          <h4 class="font-heading font-bold text-base text-slate-800">
            ${files.length === 0 ? "ยังไม่มีไฟล์แผนการสอนในคลังเก็บไฟล์" : "ไม่พบไฟล์เอกสารที่ค้นหา"}
          </h4>
          <p class="text-xs text-slate-500 mt-1">
            คลิกปุ่ม <strong>"+ อัปโหลดไฟล์เข้าคลังเก็บไฟล์"</strong> ด้านล่างหรือมุมขวาบน เมื่ออัปโหลดแล้วจะมีปุ่ม <strong>เปิดดู</strong>, <strong>แก้ไข</strong> และ <strong>ลบ</strong> แสดงบนการ์ดไฟล์ทุกไฟล์
          </p>
        </div>
        <label class="cursor-pointer inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold shadow-sm transition">
          <i class="fa-solid fa-cloud-arrow-up"></i>
          <span>+ อัปโหลดไฟล์เข้าคลังเก็บไฟล์</span>
          <input type="file" multiple onchange="handleDirectStorageUpload(this)" class="hidden" />
        </label>
      </div>
    `;
    return;
  }

  grid.innerHTML = filtered
    .map((f) => {
      const isPdf = (f.name || "").toLowerCase().endsWith(".pdf");
      const isImg = /\.(png|jpg|jpeg|svg)$/i.test(f.name || "");
      const iconClass = isPdf
        ? "fa-file-pdf text-rose-500 bg-rose-50"
        : isImg
        ? "fa-file-image text-emerald-600 bg-emerald-50"
        : "fa-file-zipper text-indigo-600 bg-indigo-50";

      return `
        <div class="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm hover:shadow-md transition flex flex-col justify-between">
          <div>
            <div class="flex items-start gap-3">
              <div class="w-12 h-12 rounded-2xl ${iconClass} flex items-center justify-center text-xl shrink-0">
                <i class="fa-solid ${iconClass.split(" ")[0]}"></i>
              </div>
              <div class="min-w-0 flex-1">
                <h4 class="font-heading font-bold text-sm text-slate-900 truncate" title="${f.name}">
                  ${f.name}
                </h4>
                <p class="text-xs text-indigo-600 font-medium mt-0.5">${f.subjectName || "แผนการจัดการเรียนรู้"}</p>
                <p class="text-xs text-slate-500 mt-0.5">ผู้อัปโหลด: ${f.ownerName || "-"}</p>
              </div>
            </div>
          </div>

          <div class="mt-4 pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
            <span class="text-[11px] text-slate-400">${f.size || ""} • ${f.uploadedAt || ""}</span>
            <div class="flex items-center gap-1.5">
              <button
                type="button"
                onclick="openDocumentViewer('${f.name}', '${f.size || ""}', '${f.url}')"
                class="px-2.5 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold transition flex items-center gap-1"
              >
                <i class="fa-regular fa-eye"></i> เปิดดู
              </button>
              <button
                type="button"
                onclick="openEditFileModal('${f.id}')"
                class="px-2.5 py-1.5 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-700 border border-amber-200 text-xs font-semibold transition flex items-center gap-1"
                title="แก้ไขข้อมูลไฟล์หรืออัปโหลดไฟล์ใหม่แทนที่"
              >
                <i class="fa-solid fa-pen-to-square"></i> แก้ไข
              </button>
              <button
                type="button"
                onclick="deleteStorageFile('${f.id}')"
                class="px-2.5 py-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-600 border border-rose-200 text-xs font-semibold transition flex items-center gap-1"
                title="ลบไฟล์นี้"
              >
                <i class="fa-regular fa-trash-can"></i> ลบ
              </button>
              <a
                href="${f.url}"
                download="${f.name}"
                class="p-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs transition"
                title="ดาวน์โหลดไฟล์"
              >
                <i class="fa-solid fa-download"></i>
              </a>
            </div>
          </div>
        </div>
      `;
    })
    .join("");
}

async function handleDirectStorageUpload(inputEl) {
  const files = Array.from(inputEl.files || []);
  if (files.length === 0) return;

  const subjPrompt = prompt("ระบุชื่อรายวิชาหรือคำอธิบายไฟล์:", "รายวิชาภาษาไทย") || "แผนการจัดการเรียนรู้";
  const ownerName = currentUser ? currentUser.name : "นางสาวเบ็ญจวรรณ สิงห์กุล";

  for (const file of files) {
    await DataStore.uploadFileToStorage(file, ownerName, subjPrompt);
  }
  DataStore.addLog(ownerName, "UPLOAD_STORAGE", `อัปโหลดไฟล์เข้าสู่พื้นที่จัดเก็บไฟล์ ${files.length} ไฟล์`);
  renderAll();
  showToast(`อัปโหลดไฟล์เข้าสู่คลังเก็บไฟล์เรียบร้อยแล้ว (${files.length} ไฟล์)`, "success");
}

// เปิดหน้าต่างแสดงเอกสาร (Built-in Document Viewer Modal)
function openDocumentViewer(fileName, fileSize, fileUrl) {
  const modal = document.getElementById("documentViewerModal");
  const titleEl = document.getElementById("docViewerTitle");
  const bodyEl = document.getElementById("docViewerBody");
  const downloadBtn = document.getElementById("docViewerDownloadBtn");
  const newTabBtn = document.getElementById("docViewerNewTabBtn");

  if (!modal) return;

  // หาก URL เป็นลิงก์จำลอง ให้ชี้ไปที่ไฟล์จริงใน uploads/
  let resolvedUrl = fileUrl || "uploads/แผนการสอนภาษาไทย_ม2_หน่วยที่1_แผนที่1.pdf";
  if (resolvedUrl.startsWith("#")) {
    resolvedUrl = "uploads/แผนการสอนภาษาไทย_ม2_หน่วยที่1_แผนที่1.pdf";
  }

  titleEl.textContent = `${fileName} ${fileSize ? `(${fileSize})` : ""}`;
  downloadBtn.href = resolvedUrl;
  downloadBtn.setAttribute("download", fileName);
  newTabBtn.href = resolvedUrl;

  const lower = (fileName || "").toLowerCase();
  if (lower.endsWith(".pdf") || resolvedUrl.endsWith(".pdf") || resolvedUrl.startsWith("data:application/pdf")) {
    bodyEl.innerHTML = `
      <iframe
        src="${resolvedUrl}"
        class="w-full h-[75vh] rounded-xl border border-slate-200 bg-white"
        title="${fileName}"
      ></iframe>
    `;
  } else if (/\.(png|jpg|jpeg|gif|svg)$/i.test(lower) || resolvedUrl.startsWith("data:image/")) {
    bodyEl.innerHTML = `
      <div class="flex items-center justify-center bg-slate-900/5 p-4 rounded-xl min-h-[60vh]">
        <img src="${resolvedUrl}" alt="${fileName}" class="max-h-[72vh] w-auto rounded-lg shadow-lg object-contain" />
      </div>
    `;
  } else {
    bodyEl.innerHTML = `
      <div class="p-10 text-center bg-white rounded-2xl border border-slate-200 space-y-4">
        <div class="w-16 h-16 rounded-2xl bg-indigo-50 text-indigo-600 flex items-center justify-center text-3xl mx-auto">
          <i class="fa-solid fa-file-word"></i>
        </div>
        <div>
          <h4 class="font-heading font-bold text-lg text-slate-900">${fileName}</h4>
          <p class="text-xs text-slate-500 mt-1">ขนาดไฟล์: ${fileSize || "-"} • จัดเก็บอยู่ในพื้นที่เก็บไฟล์ของโรงเรียนเรียบร้อยแล้ว</p>
        </div>
        <div class="flex items-center justify-center gap-3 pt-2">
          <a
            href="${resolvedUrl}"
            download="${fileName}"
            class="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold shadow-sm"
          >
            <i class="fa-solid fa-download mr-1.5"></i>ดาวน์โหลดไฟล์เอกสารนี้ลงคอมพิวเตอร์
          </a>
        </div>
      </div>
    `;
  }

  modal.classList.remove("hidden");
}

function closeDocumentViewer() {
  const modal = document.getElementById("documentViewerModal");
  if (modal) modal.classList.add("hidden");
}

function openEditFileModal(fileId) {
  const f = (DataStore.data.storageFiles || []).find((x) => x.id === fileId);
  if (!f) return;
  document.getElementById("editFileIdInput").value = f.id;
  document.getElementById("editFileNameInput").value = f.name || "";
  document.getElementById("editFileSubjectInput").value = f.subjectName || "";
  document.getElementById("editFileOwnerInput").value = f.ownerName || "";
  const replaceInput = document.getElementById("editFileReplaceInput");
  if (replaceInput) replaceInput.value = "";
  const modal = document.getElementById("editFileModal");
  if (modal) modal.classList.remove("hidden");
}

function closeEditFileModal() {
  const modal = document.getElementById("editFileModal");
  if (modal) modal.classList.add("hidden");
}

async function handleEditFileSubmit(event) {
  event.preventDefault();
  const fileId = document.getElementById("editFileIdInput").value;
  const name = document.getElementById("editFileNameInput").value.trim();
  const subjectName = document.getElementById("editFileSubjectInput").value.trim();
  const ownerName = document.getElementById("editFileOwnerInput").value.trim();
  const replaceInput = document.getElementById("editFileReplaceInput");
  const newFileObj = replaceInput && replaceInput.files && replaceInput.files[0] ? replaceInput.files[0] : null;

  const updated = await DataStore.updateFileInStorage(fileId, { name, subjectName, ownerName }, newFileObj);
  if (updated) {
    draftSubjects.forEach((sub) => {
      if (sub.files) {
        sub.files = sub.files.map((df) =>
          df.id === fileId ? { ...df, name: updated.name, size: updated.size, url: updated.url } : df
        );
      }
    });
    const actor = currentUser ? currentUser.name : ownerName || "ผู้ใช้งาน";
    DataStore.addLog(actor, "EDIT_FILE", `แก้ไขข้อมูลไฟล์: ${updated.name} (${updated.subjectName})`);
    closeEditFileModal();
    renderAll();
    showToast(`บันทึกการแก้ไขไฟล์ "${updated.name}" เรียบร้อยแล้ว`, "success");
  }
}

function openEditFileByMeta(fileName, fileUrl) {
  const f = (DataStore.data.storageFiles || []).find(
    (x) => x.name === fileName && (!fileUrl || x.url === fileUrl)
  ) || (DataStore.data.storageFiles || []).find((x) => x.name === fileName);
  if (f) {
    openEditFileModal(f.id);
  } else {
    showToast("ไม่พบข้อมูลไฟล์นี้ในคลังเก็บไฟล์", "error");
  }
}

function deleteFileByMeta(fileName, fileUrl) {
  const f = (DataStore.data.storageFiles || []).find(
    (x) => x.name === fileName && (!fileUrl || x.url === fileUrl)
  ) || (DataStore.data.storageFiles || []).find((x) => x.name === fileName);
  if (f) {
    deleteStorageFile(f.id);
  } else {
    if (!confirm(`ยืนยันการลบไฟล์ "${fileName}" ออกจากรายการหรือไม่?`)) return;
    DataStore.data.submissions.forEach((m) => {
      (m.subjects || []).forEach((s) => {
        if (s.files) s.files = s.files.filter((x) => x.name !== fileName);
      });
    });
    DataStore.saveLocal();
    renderAll();
    showToast(`ลบไฟล์ "${fileName}" เรียบร้อยแล้ว`, "info");
  }
}

function deleteStorageFile(fileId) {
  const f = (DataStore.data.storageFiles || []).find((x) => x.id === fileId);
  if (!f) return;
  if (!confirm(`ยืนยันการลบไฟล์ "${f.name}" ออกจากคลังเก็บไฟล์หรือไม่?`)) return;

  const deleted = DataStore.deleteFileFromStorage(fileId);
  if (deleted) {
    const actor = currentUser ? currentUser.name : "ผู้ใช้งาน";
    DataStore.addLog(actor, "DELETE_FILE", `ลบไฟล์ออกจากคลังเก็บไฟล์: ${deleted.name}`);
    renderAll();
    showToast(`ลบไฟล์ "${deleted.name}" เรียบร้อยแล้ว`, "info");
  }
}

// ============================================================================
// 7. ศูนย์จัดการฐานข้อมูลสำหรับผู้ดูแลระบบ (Admin Database Management Center)
// ============================================================================
function switchAdminDbSubTab(subTab) {
  activeAdminDbSubTab = subTab;
  ["memos", "personnel", "subjects", "settings", "logs"].forEach((t) => {
    const panel = document.getElementById(`admin-db-panel-${t}`);
    if (panel) panel.classList.toggle("hidden", t !== subTab);
    const btn = document.getElementById(`admin-db-btn-${t}`);
    if (btn) {
      btn.className =
        t === subTab
          ? "px-4 py-2 rounded-xl text-xs font-bold bg-indigo-600 text-white shadow-sm transition"
          : "px-4 py-2 rounded-xl text-xs font-semibold bg-slate-100 text-slate-600 hover:bg-slate-200 transition";
    }
  });
  renderAdminDatabaseView();
}

function renderAdminDatabaseView() {
  const s = DataStore.data.settings;
  const submissions = DataStore.data.submissions || [];
  const personnel = DataStore.data.personnel || [];
  const storageFiles = DataStore.data.storageFiles || [];
  const logs = DataStore.data.logs || [];

  const cMemos = document.getElementById("dbCountMemos");
  if (cMemos) {
    cMemos.textContent = submissions.length;
    document.getElementById("dbCountPersonnel").textContent = personnel.length;
    document.getElementById("dbCountFiles").textContent = storageFiles.length;
    document.getElementById("dbCountLogs").textContent = logs.length;
  }

  // 1) ตาราง Memos
  const memosBody = document.getElementById("adminDbMemosBody");
  if (memosBody) {
    memosBody.innerHTML =
      submissions.length === 0
        ? `<tr><td colspan="7" class="py-8 text-center text-xs text-slate-400">ยังไม่มีรายการบันทึกข้อความขออนุมัติใช้แผน (ลบข้อมูลตัวอย่างออกแล้ว)</td></tr>`
        : submissions
            .map(
              (m) => `
        <tr class="border-b border-slate-100 hover:bg-slate-50">
          <td class="py-2.5 px-3 font-mono text-xs font-bold text-indigo-600">${m.id}</td>
          <td class="py-2.5 px-3 text-xs font-semibold">${m.docNumber}</td>
          <td class="py-2.5 px-3 text-xs">${m.docDateDay} ${m.docDateMonth} ${m.docDateYear}</td>
          <td class="py-2.5 px-3 text-xs font-semibold text-slate-800">${m.teacherName}</td>
          <td class="py-2.5 px-3 text-xs">${m.subjects.map((x) => x.subjectName).join(", ")}</td>
          <td class="py-2.5 px-3 text-xs">${renderOverallStatusBadge(m.status)}</td>
          <td class="py-2.5 px-3 text-right space-x-1">
            <button onclick="selectMemo('${m.id}'); switchTab('list');" class="px-2 py-1 rounded bg-indigo-50 text-indigo-700 text-xs font-medium hover:bg-indigo-100">เปิดดู</button>
            <button onclick="deleteMemoByAdmin('${m.id}')" class="px-2 py-1 rounded bg-rose-50 text-rose-600 text-xs font-medium hover:bg-rose-100">ลบ</button>
          </td>
        </tr>
      `
            )
            .join("");
  }

  // 2) ตาราง Personnel
  const tbodyPersonnel = document.getElementById("settingsPersonnelTableBody");
  if (tbodyPersonnel) {
    tbodyPersonnel.innerHTML = personnel
      .map((p) => {
        const myMemos = submissions.filter((m) => m.teacherName === p.name);
        return `
        <tr class="border-b border-slate-100 hover:bg-slate-50">
          <td class="py-2.5 px-3 text-center font-semibold text-slate-600">${toThaiNumber(p.order)}</td>
          <td class="py-2.5 px-3 font-mono text-xs text-slate-500">${p.id} (PIN: ${p.pin || "1234"})</td>
          <td class="py-2.5 px-3 font-medium text-slate-900">${p.name}</td>
          <td class="py-2.5 px-3 text-slate-600">${p.position}</td>
          <td class="py-2.5 px-3 text-xs text-indigo-600 font-medium">${p.roleBadge}</td>
          <td class="py-2.5 px-3 text-xs">
            ${
              myMemos.length > 0
                ? `<span class="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 font-semibold">ส่งแล้ว (${myMemos.length} ฉบับ)</span>`
                : `<span class="px-2 py-0.5 rounded-full bg-slate-100 text-slate-500">ยังไม่ส่ง</span>`
            }
          </td>
          <td class="py-2.5 px-3 text-right">
            <button onclick="deletePersonnelByAdmin('${p.id}')" class="text-xs text-rose-600 hover:underline">ลบ</button>
          </td>
        </tr>
      `;
      })
      .join("");
  }

  // 3) ตาราง Subjects & Files
  const filesBody = document.getElementById("adminDbFilesBody");
  if (filesBody) {
    filesBody.innerHTML =
      storageFiles.length === 0
        ? `<tr><td colspan="7" class="py-8 text-center text-xs text-slate-400">ยังไม่มีไฟล์ในพื้นที่จัดเก็บไฟล์ (ลบไฟล์ตัวอย่างออกแล้ว)</td></tr>`
        : storageFiles
            .map(
              (f, i) => `
        <tr class="border-b border-slate-100 hover:bg-slate-50">
          <td class="py-2.5 px-3 font-mono text-xs text-slate-500">${f.id || "FILE-" + (i + 1)}</td>
          <td class="py-2.5 px-3 text-xs font-semibold text-indigo-600">${f.subjectName || "-"}</td>
          <td class="py-2.5 px-3 text-xs font-medium text-slate-800">${f.ownerName || "-"}</td>
          <td class="py-2.5 px-3 text-xs text-emerald-700 font-medium">${f.name}</td>
          <td class="py-2.5 px-3 text-xs text-slate-500">${f.size || "-"}</td>
          <td class="py-2.5 px-3 text-xs text-slate-500">${f.uploadedAt || "-"}</td>
          <td class="py-2.5 px-3 text-right space-x-1 whitespace-nowrap">
            <button onclick="openDocumentViewer('${f.name}', '${f.size || ""}', '${f.url}')" class="px-2 py-1 rounded bg-indigo-50 text-indigo-700 text-xs font-semibold hover:bg-indigo-100">
              <i class="fa-regular fa-eye mr-1"></i>ดู
            </button>
            <button onclick="openEditFileModal('${f.id}')" class="px-2 py-1 rounded bg-amber-50 text-amber-700 text-xs font-semibold hover:bg-amber-100">
              <i class="fa-solid fa-pen-to-square mr-1"></i>แก้ไข
            </button>
            <button onclick="deleteStorageFile('${f.id}')" class="px-2 py-1 rounded bg-rose-50 text-rose-600 text-xs font-semibold hover:bg-rose-100">
              <i class="fa-regular fa-trash-can mr-1"></i>ลบ
            </button>
          </td>
        </tr>
      `
            )
            .join("");
  }

  // 4) ตาราง Settings
  const elHeader = document.getElementById("setSchoolHeader");
  if (elHeader) {
    elHeader.value = s.schoolHeaderFull || "";
    document.getElementById("setAcademicHeadName").value = s.academicHeadName || "";
    document.getElementById("setDeputyName").value = s.deputyDirectorName || "";
    document.getElementById("setDirectorName").value = s.directorName || "";
    document.getElementById("setGasUrl").value = s.gasWebAppUrl || "";
    document.getElementById("setDriveFolderId").value = s.driveFolderId || "";
  }

  // 5) ตาราง Logs
  const logsBody = document.getElementById("adminDbLogsBody");
  if (logsBody) {
    logsBody.innerHTML = logs
      .map(
        (l) => `
        <tr class="border-b border-slate-100 hover:bg-slate-50">
          <td class="py-2 px-3 text-xs text-slate-500">${l.timestamp}</td>
          <td class="py-2 px-3 text-xs font-semibold text-slate-800">${l.actor}</td>
          <td class="py-2 px-3 font-mono text-xs text-indigo-600 font-semibold">${l.action}</td>
          <td class="py-2 px-3 text-xs text-slate-700">${l.detail}</td>
        </tr>
      `
      )
      .join("");
  }
}

function deleteMemoByAdmin(memoId) {
  DataStore.data.submissions = DataStore.data.submissions.filter((m) => m.id !== memoId);
  DataStore.addLog("Admin", "DELETE_MEMO", `ลบบันทึกข้อความรหัส ${memoId}`);
  DataStore.saveLocal();
  if (activeMemoId === memoId && DataStore.data.submissions.length > 0) {
    activeMemoId = DataStore.data.submissions[0].id;
  }
  renderAll();
  showToast(`ลบรายการ ${memoId} ออกจากฐานข้อมูลแล้ว`, "info");
}

function deletePersonnelByAdmin(personId) {
  if (DataStore.data.personnel.length <= 1) return;
  const target = DataStore.data.personnel.find((p) => p.id === personId);
  DataStore.data.personnel = DataStore.data.personnel.filter((p) => p.id !== personId);
  DataStore.addLog("Admin", "DELETE_PERSONNEL", `ลบรายชื่อ ${target ? target.name : personId}`);
  DataStore.saveLocal();
  renderAll();
  showToast("ลบรายชื่อบุคลากรเรียบร้อยแล้ว", "info");
}

function handleAddPersonnel(event) {
  event.preventDefault();
  const name = document.getElementById("newPersonName").value.trim();
  const pos = document.getElementById("newPersonPosition").value.trim() || "ครู";
  if (!name) return;

  const nextOrder = DataStore.data.personnel.length + 1;
  DataStore.data.personnel.push({
    order: nextOrder,
    id: "P" + String(nextOrder).padStart(2, "0"),
    username: "T" + String(nextOrder).padStart(2, "0"),
    pin: "1234",
    name,
    position: pos,
    department: "กลุ่มสาระการเรียนรู้",
    role: "teacher",
    roleBadge: pos,
    avatar: name.slice(0, 2)
  });

  DataStore.addLog("Admin", "ADD_PERSONNEL", `เพิ่มรายชื่อบุคลากร: ${name} (${pos})`);
  DataStore.saveLocal();
  event.target.reset();
  renderAll();
  showToast(`เพิ่มรายชื่อ ${name} (${pos}) เข้าสู่ฐานข้อมูลเรียบร้อยแล้ว`, "success");
}

function saveSettingsForm(event) {
  event.preventDefault();
  const s = DataStore.data.settings;
  s.schoolHeaderFull = document.getElementById("setSchoolHeader").value.trim();
  s.academicHeadName = document.getElementById("setAcademicHeadName").value.trim();
  s.deputyDirectorName = document.getElementById("setDeputyName").value.trim();
  s.directorName = document.getElementById("setDirectorName").value.trim();
  s.gasWebAppUrl = document.getElementById("setGasUrl").value.trim();
  s.driveFolderId = document.getElementById("setDriveFolderId").value.trim();

  DataStore.addLog("Admin", "UPDATE_SETTINGS", "อัปเดตการตั้งค่าผู้ลงนามและการเชื่อมต่อฐานข้อมูล");
  DataStore.saveLocal();
  renderAll();
  showToast("บันทึกการตั้งค่าฐานข้อมูลเรียบร้อยแล้ว", "success");
}

function exportDatabaseJsonBackup() {
  const jsonStr = JSON.stringify(DataStore.data, null, 2);
  const blob = new Blob([jsonStr], { type: "application/json;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "db_backup_wat_ratbamrung_2569.json";
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  showToast("ดาวน์โหลดไฟล์สำรองฐานข้อมูล (JSON) เรียบร้อยแล้ว", "success");
}

function exportDatabaseCsvSummary() {
  const headers = [
    "ลำดับ",
    "รหัสบุคลากร",
    "ชื่อ-นามสกุล",
    "ตำแหน่ง",
    "จำนวนบันทึกข้อความที่ส่ง",
    "สถานะล่าสุด"
  ];
  const rows = DataStore.data.personnel.map((p) => {
    const memos = DataStore.data.submissions.filter((m) => m.teacherName === p.name);
    const latestStatus =
      memos.length === 0
        ? "ยังไม่ได้ส่ง"
        : memos.some((m) => m.status === "approved_all")
        ? "ผอ.อนุมัติใช้แผนแล้ว"
        : "อยู่ระหว่างพิจารณา";
    return [p.order, p.id, `"${p.name}"`, `"${p.position}"`, memos.length, latestStatus];
  });
  const csv = "\uFEFF" + [headers.join(","), ...rows.map((r) => r.join(","))].join("\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "รายงานฐานข้อมูลการส่งแผน_รร.วัดราษฎร์บำรุง_2569.csv";
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  showToast("ส่งออกรายงานสรุปฐานข้อมูล (CSV) เรียบร้อยแล้ว", "success");
}

function showToast(message, type = "info") {
  const container = document.getElementById("toastContainer");
  if (!container) return;
  const colors = {
    success: "bg-emerald-600 text-white",
    error: "bg-rose-600 text-white",
    info: "bg-slate-800 text-white"
  };
  const el = document.createElement("div");
  el.className = `px-4 py-3 rounded-xl shadow-lg text-sm font-medium animate-fade-in ${colors[type] || colors.info}`;
  el.textContent = message;
  container.appendChild(el);
  setTimeout(() => el.remove(), 3500);
}
