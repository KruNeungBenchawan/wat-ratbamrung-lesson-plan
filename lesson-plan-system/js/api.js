// ระบบจัดการฐานข้อมูลผู้ดูแลระบบ & พื้นที่จัดเก็บไฟล์ (File Storage & DB Layer)
// โรงเรียนวัดราษฎร์บำรุง อำเภอหนองแค จังหวัดสระบุรี
const STORAGE_KEY = "WAT_RATBAMRUNG_MEMO_PLAN_2569_CLEAN_V1";

const DataStore = {
  data: null,

  init() {
    // ล้างค่าแคชรุ่นเก่าที่มีข้อมูลตัวอย่างออกอัตโนมัติ
    ["WAT_RATBAMRUNG_MEMO_PLAN_2569_V5", "WAT_RATBAMRUNG_MEMO_PLAN_2569_V4", "WAT_RATBAMRUNG_MEMO_PLAN_2569_V3"].forEach((k) => {
      localStorage.removeItem(k);
    });

    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) {
      try {
        this.data = JSON.parse(saved);
        if (!this.data.logs) this.data.logs = INITIAL_MOCK_DATA.logs || [];
        if (!this.data.storageFiles) this.data.storageFiles = INITIAL_MOCK_DATA.storageFiles || [];
        // ซิงค์รายชื่อบุคลากรใหม่จาก INITIAL_MOCK_DATA เข้าแคชเดิมโดยไม่ทับข้อมูลที่แก้ไว้แล้ว
        if (Array.isArray(this.data.personnel) && Array.isArray(INITIAL_MOCK_DATA.personnel)) {
          const existingIds = new Set(this.data.personnel.map((p) => p.id));
          let added = false;
          INITIAL_MOCK_DATA.personnel.forEach((p) => {
            if (!existingIds.has(p.id)) {
              this.data.personnel.push(JSON.parse(JSON.stringify(p)));
              added = true;
            }
          });
          if (added) this.saveLocal();
        }
      } catch (e) {
        this.data = JSON.parse(JSON.stringify(INITIAL_MOCK_DATA));
      }
    } else {
      this.data = JSON.parse(JSON.stringify(INITIAL_MOCK_DATA));
      this.saveLocal();
    }
    return this.data;
  },

  saveLocal() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(this.data));
    fetch("/api/db", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(this.data, null, 2)
    }).catch(() => {});
  },

  // อัปโหลดไฟล์เข้าสู่พื้นที่จัดเก็บไฟล์ของระบบ (/uploads)
  async uploadFileToStorage(file, ownerName = "", subjectName = "แผนการจัดการเรียนรู้") {
    return new Promise((resolve) => {
      const reader = new FileReader();
      reader.onload = async () => {
        const base64 = reader.result.split(",")[1];
        const sizeStr =
          file.size >= 1024 * 1024
            ? (file.size / (1024 * 1024)).toFixed(2) + " MB"
            : (file.size / 1024).toFixed(1) + " KB";
        const ext = "." + (file.name.split(".").pop() || "pdf").toLowerCase();

        let fileUrl = reader.result; // Data URL fallback
        try {
          const res = await fetch("/api/upload", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              name: file.name,
              base64
            })
          });
          const json = await res.json();
          if (json && json.ok && json.url) {
            fileUrl = json.url;
          }
        } catch (err) {
          console.warn("Local server upload fallback to DataURL", err);
        }

        const now = new Date();
        const dateStr = now.toLocaleDateString("th-TH", {
          day: "numeric",
          month: "short",
          year: "numeric"
        });

        const fileRecord = {
          id: "FILE-" + Date.now() + "-" + Math.floor(Math.random() * 100),
          name: file.name,
          subjectName,
          ownerName,
          size: sizeStr,
          ext,
          url: fileUrl,
          uploadedAt: dateStr
        };

        if (!this.data.storageFiles) this.data.storageFiles = [];
        this.data.storageFiles.unshift(fileRecord);
        this.saveLocal();
        resolve(fileRecord);
      };
      reader.readAsDataURL(file);
    });
  },

  async updateFileInStorage(fileId, updates = {}, newFileObj = null) {
    if (!this.data.storageFiles) return null;
    const idx = this.data.storageFiles.findIndex((f) => f.id === fileId);
    if (idx === -1) return null;

    const existing = this.data.storageFiles[idx];
    const oldName = existing.name;
    const oldUrl = existing.url;

    let updated = {
      ...existing,
      name: (updates.name || existing.name).trim(),
      subjectName: (updates.subjectName !== undefined ? updates.subjectName : existing.subjectName).trim(),
      ownerName: (updates.ownerName !== undefined ? updates.ownerName : existing.ownerName).trim()
    };

    if (newFileObj) {
      const uploaded = await new Promise((resolve) => {
        const reader = new FileReader();
        reader.onload = async () => {
          const base64 = reader.result.split(",")[1];
          const sizeStr =
            newFileObj.size >= 1024 * 1024
              ? (newFileObj.size / (1024 * 1024)).toFixed(2) + " MB"
              : (newFileObj.size / 1024).toFixed(1) + " KB";
          const ext = "." + (newFileObj.name.split(".").pop() || "pdf").toLowerCase();
          let fileUrl = reader.result;
          try {
            const res = await fetch("/api/upload", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ name: newFileObj.name, base64 })
            });
            const json = await res.json();
            if (json && json.ok && json.url) fileUrl = json.url;
          } catch (err) {
            console.warn("Local server upload fallback to DataURL", err);
          }
          resolve({
            name: updates.name && updates.name.trim() ? updates.name.trim() : newFileObj.name,
            size: sizeStr,
            ext,
            url: fileUrl,
            uploadedAt: new Date().toLocaleDateString("th-TH", { day: "numeric", month: "short", year: "numeric" })
          });
        };
        reader.readAsDataURL(newFileObj);
      });
      updated = { ...updated, ...uploaded };
    }

    this.data.storageFiles[idx] = updated;

    // อัปเดตชื่อไฟล์และลิงก์ที่อ้างอิงอยู่ในบันทึกข้อความ (submissions) ด้วย
    if (this.data.submissions) {
      this.data.submissions.forEach((m) => {
        (m.subjects || []).forEach((s) => {
          if (s.files) {
            s.files = s.files.map((f) =>
              f.name === oldName && f.url === oldUrl
                ? { name: updated.name, size: updated.size, url: updated.url }
                : f
            );
          }
        });
      });
    }

    this.saveLocal();
    return updated;
  },

  deleteFileFromStorage(fileId) {
    if (!this.data.storageFiles) return null;
    const target = this.data.storageFiles.find((f) => f.id === fileId);
    if (!target) return null;

    this.data.storageFiles = this.data.storageFiles.filter((f) => f.id !== fileId);

    // ลบไฟล์ที่อ้างอิงอยู่ในบันทึกข้อความออกด้วย เพื่อไม่ให้เกิดลิงก์เสีย
    if (this.data.submissions) {
      this.data.submissions.forEach((m) => {
        (m.subjects || []).forEach((s) => {
          if (s.files) {
            s.files = s.files.filter((f) => !(f.name === target.name && f.url === target.url));
          }
        });
      });
    }

    // แจ้งเซิร์ฟเวอร์ Node (ถ้ามี) ให้ลบไฟล์จริงใน uploads/
    fetch("/api/delete-file", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: target.name })
    }).catch(() => {});

    this.saveLocal();
    return target;
  },

  addLog(actor, action, detail) {
    if (!this.data.logs) this.data.logs = [];
    const now = new Date();
    const ts =
      now.toLocaleDateString("th-TH", { day: "2-digit", month: "short", year: "numeric" }) +
      " " +
      now.toTimeString().slice(0, 5);
    this.data.logs.unshift({
      timestamp: ts,
      actor,
      action,
      detail
    });
    this.saveLocal();
  },

  resetDemoData() {
    this.data = JSON.parse(JSON.stringify(INITIAL_MOCK_DATA));
    this.saveLocal();
    return this.data;
  },

  isLiveGasConnected() {
    return Boolean(
      this.data &&
      this.data.settings &&
      this.data.settings.gasWebAppUrl &&
      this.data.settings.gasWebAppUrl.trim().startsWith("https://script.google.com/")
    );
  },

  async callGasApi(action, payload = {}) {
    if (!this.isLiveGasConnected()) {
      return { ok: true, mode: "demo" };
    }
    const url = this.data.settings.gasWebAppUrl.trim();
    try {
      const response = await fetch(url, {
        method: "POST",
        headers: {
          "Content-Type": "text/plain;charset=utf-8"
        },
        body: JSON.stringify({
          action,
          payload,
          driveFolderId: this.data.settings.driveFolderId || ""
        })
      });
      return await response.json();
    } catch (error) {
      console.warn("GAS API Warning:", error);
      return { ok: false, error: error.message };
    }
  }
};
