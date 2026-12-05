# ระบบส่งแผนการจัดการเรียนรู้และขออนุมัติใช้แผน (Web App รองรับทุกอุปกรณ์)
**โรงเรียนวัดราษฎร์บำรุง อำเภอหนองแค จังหวัดสระบุรี (สพป.สระบุรี เขต ๒)**

เว็บแอปพลิเคชันสำหรับครูผู้สอน หัวหน้าฝ่ายงานบริหารวิชาการ รองผู้อำนวยการ และผู้อำนวยการโรงเรียนวัดราษฎร์บำรุง รองรับการเข้าใช้งานได้จากทุกอุปกรณ์ (**โทรศัพท์มือถือ iOS/Android, แท็บเล็ต iPad, และคอมพิวเตอร์ PC/Mac**) พร้อมระบบติดตั้งเป็นไอคอนแอปพลิเคชันบนหน้าจอ (PWA)

---

## 🌐 ลิงก์เข้าใช้งานเว็บแอปจากทุกอุปกรณ์

1. **ลิงก์เว็บแอปออนไลน์ (Cloud HTTPS — เข้าได้จากทุกที่ผ่าน 4G/5G/Wi-Fi):**
   - 🔗 **https://kruneungbenchawan.github.io/wat-ratbamrung-lesson-plan/** (GitHub Pages หลัก)
   - 🔗 **https://wat-ratbamrung-lesson-plan.netlify.app** (Netlify สำรอง)
2. **ลิงก์เครือข่าย Wi-Fi ภายในโรงเรียน (LAN Server):**
   - 🔗 **http://192.168.1.5:8080** (และ **http://localhost:8080** บนเครื่องแม่ข่าย)
3. **ฐานข้อมูล Google Sheets ออนไลน์:**
   - 📊 **[เปิดฐานข้อมูลระบบส่งแผนการสอน_โรงเรียนวัดราษฎร์บำรุง_2569](https://docs.google.com/spreadsheets/d/1-teDXwD_b9Dij_Iw5pIqMwy2ta0GFqiCowLIw8jtrrg/edit)**

---

## 📱 การใช้งานบนมือถือ แท็บเล็ต และคอมพิวเตอร์ (Multi-Device & PWA)

- **สแกน QR Code เข้าใช้งานทันที**: คลิกปุ่ม **"เข้าใช้จากทุกอุปกรณ์ / QR Code"** บนแถบด้านบนของเว็บแอป เพื่อสแกน QR Code ด้วยกล้องมือถือหรือ LINE
- **แถบเมนูด้านล่างสำหรับมือถือ (Mobile Bottom Navigation Bar)**: เมื่อเปิดบนสมาร์ทโฟนจะมีแถบเมนู 5 ปุ่มด้านล่าง (`หน้าแรก`, `ส่งแผน`, `อนุมัติแผน`, `คลังไฟล์`, `ฐานข้อมูล`) กดสลับหน้าได้สะดวกด้วยมือเดียว
- **ติดตั้งเป็นแอปลงหน้าจอโฮม (Install PWA)**:
  - **Android / Chrome / Edge**: กดปุ่ม **"ติดตั้งแอป"** บนแถบด้านบนของเว็บ
  - **iPhone / iPad (Safari)**: เปิดลิงก์ใน Safari → แตะปุ่ม **แชร์ (Share)** → เลือก **"เพิ่มไปยังหน้าจอโฮม (Add to Home Screen)"**

---

## 🗂️ โครงสร้างไฟล์สำคัญในโปรเจกต์

- [index.html](file:///d:/ปี69/แผน/lesson-plan-system/index.html) — หน้าเว็บแอปพลิเคชันหลัก (Responsive + PWA + QR Code Modal + Document Viewer)
- [manifest.json](file:///d:/ปี69/แผน/lesson-plan-system/manifest.json) & [sw.js](file:///d:/ปี69/แผน/lesson-plan-system/sw.js) — ไฟล์ระบบ Progressive Web App (PWA) สำหรับติดตั้งลงมือถือและแท็บเล็ต
- [css/style.css](file:///d:/ปี69/แผน/lesson-plan-system/css/style.css) — สไตล์หน้าเว็บแบบ Responsive และฟอร์มกระดาษบันทึกข้อความราชการ A4
- [js/app.js](file:///d:/ปี69/แผน/lesson-plan-system/js/app.js) — ระบบลงชื่อเข้าใช้ตามบทบาท, อัปโหลดไฟล์แผน, บันทึกข้อความพร้อมตราครุฑ, อนุมัติ 3 ขั้นตอน, และสร้าง QR Code
- [js/api.js](file:///d:/ปี69/แผน/lesson-plan-system/js/api.js) — ระบบเชื่อมต่อคลังไฟล์ `uploads/`, ฐานข้อมูล `database/db.json`, และ Google Apps Script API
- [server.js](file:///d:/ปี69/แผน/lesson-plan-system/server.js) — เซิร์ฟเวอร์ Node.js สำหรับรันในเครือข่ายโรงเรียนและบันทึกไฟล์ลงโฟลเดอร์ `uploads/`
- [uploads/](file:///d:/ปี69/แผน/lesson-plan-system/uploads) — พื้นที่จัดเก็บไฟล์แผนการสอนทั้งหมดของโรงเรียน
- [database/ฐานข้อมูลระบบส่งแผนการสอน_โรงเรียนวัดราษฎร์บำรุง_2569.xlsx](file:///d:/ปี69/แผน/lesson-plan-system/database/ฐานข้อมูลระบบส่งแผนการสอน_โรงเรียนวัดราษฎร์บำรุง_2569.xlsx) — ไฟล์ฐานข้อมูล Excel สำหรับผู้ดูแลระบบ
