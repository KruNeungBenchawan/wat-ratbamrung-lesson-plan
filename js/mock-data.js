// ข้อมูลบุคลากร สิทธิ์การลงชื่อเข้าใช้ และคลังจัดเก็บไฟล์แผนการสอน
// โรงเรียนวัดราษฎร์บำรุง อำเภอหนองแค จังหวัดสระบุรี (ลบข้อมูลตัวอย่างออกแล้ว พร้อมใช้งานจริง)

const INITIAL_MOCK_DATA = {
  settings: {
    schoolName: "โรงเรียนวัดราษฎร์บำรุง",
    schoolHeaderFull: "โรงเรียนวัดราษฎร์บำรุง อำเภอหนองแค จังหวัดสระบุรี",
    esaName: "สำนักงานเขตพื้นที่การศึกษาประถมศึกษาสระบุรี เขต ๒",
    academicYear: "๒๕๖๙",
    semester: "๑",
    academicHeadName: "นางสาวเบ็ญจวรรณ สิงห์กุล",
    academicHeadPosition: "หัวหน้าฝ่ายงานบริหารวิชาการ",
    deputyDirectorName: "นายชยพล วัฒนชัย",
    deputyDirectorPosition: "รองผู้อำนวยการโรงเรียนวัดราษฎร์บำรุง",
    directorName: "นายอำนาจ สุคตะ",
    directorPosition: "ผู้อำนวยการโรงเรียนวัดราษฎร์บำรุง",
    spreadsheetId: "1-teDXwD_b9Dij_Iw5pIqMwy2ta0GFqiCowLIw8jtrrg",
    spreadsheetUrl: "https://docs.google.com/spreadsheets/d/1-teDXwD_b9Dij_Iw5pIqMwy2ta0GFqiCowLIw8jtrrg/edit",
    gasWebAppUrl: "",
    driveFolderId: ""
  },

  // ตารางที่ 1: Personnel (ทะเบียนผู้บริหาร คณะครู และบุคลากรทั้งโรงเรียน 16 ท่าน พร้อมรหัสผ่านเข้าสู่ระบบ)
  personnel: [
    {
      order: 1,
      id: "P01",
      username: "director",
      pin: "1234",
      name: "นายอำนาจ สุคตะ",
      position: "ผู้อำนวยการโรงเรียน",
      department: "ผู้บริหารสถานศึกษา",
      role: "director",
      roleBadge: "ผู้อำนวยการโรงเรียน (ผู้อนุมัติขั้นที่ ๓)",
      avatar: "อส"
    },
    {
      order: 2,
      id: "P02",
      username: "deputy",
      pin: "1234",
      name: "นายชยพล วัฒนชัย",
      position: "รองผู้อำนวยการโรงเรียน",
      department: "ผู้บริหารสถานศึกษา",
      role: "deputy",
      roleBadge: "รองผู้อำนวยการโรงเรียน (ผู้พิจารณาอนุมัติขั้นที่ ๒)",
      avatar: "ชว"
    },
    {
      order: 3,
      id: "P03",
      username: "T03",
      pin: "1234",
      name: "นางอุไรวรรณ พิชพืชพันธ์",
      position: "ครู",
      department: "กลุ่มสาระการเรียนรู้",
      role: "teacher",
      roleBadge: "ครูผู้สอน",
      avatar: "อพ"
    },
    {
      order: 4,
      id: "P04",
      username: "T04",
      pin: "1234",
      name: "นายธีรชัย รัตนสุริยพันธ์",
      position: "ครู",
      department: "กลุ่มสาระการเรียนรู้",
      role: "teacher",
      roleBadge: "ครูผู้สอน",
      avatar: "ธร"
    },
    {
      order: 5,
      id: "P05",
      username: "T05",
      pin: "1234",
      name: "นางจีรนันทร์ จูปรางค์",
      position: "ครู",
      department: "กลุ่มสาระการเรียนรู้",
      role: "teacher",
      roleBadge: "ครูผู้สอน",
      avatar: "จจ"
    },
    {
      order: 6,
      id: "P06",
      username: "T06",
      pin: "1234",
      name: "นางสาวสาวิตรี แก้วเหล็ก",
      position: "ครู",
      department: "กลุ่มสาระการเรียนรู้",
      role: "teacher",
      roleBadge: "ครูผู้สอน",
      avatar: "สก"
    },
    {
      order: 7,
      id: "P07",
      username: "T07",
      pin: "1234",
      name: "นางประภาพร พวงใบดี",
      position: "ครู",
      department: "กลุ่มสาระการเรียนรู้",
      role: "teacher",
      roleBadge: "ครูผู้สอน",
      avatar: "ปพ"
    },
    {
      order: 8,
      id: "P08",
      username: "academic",
      pin: "1234",
      name: "นางสาวเบ็ญจวรรณ สิงห์กุล",
      position: "ครู",
      department: "ภาษาไทย",
      role: "academic_teacher",
      roleBadge: "ครูผู้สอน & หัวหน้าฝ่ายงานบริหารวิชาการ (ผู้อนุมัติขั้นที่ ๑ / Admin)",
      avatar: "บส"
    },
    {
      order: 9,
      id: "P09",
      username: "T09",
      pin: "1234",
      name: "นางสาวสิริวิมล จินาพุก",
      position: "ครู",
      department: "กลุ่มสาระการเรียนรู้",
      role: "teacher",
      roleBadge: "ครูผู้สอน",
      avatar: "สจ"
    },
    {
      order: 10,
      id: "P10",
      username: "T10",
      pin: "1234",
      name: "นางสาววัลลภดา กล่ำทอง",
      position: "ครู",
      department: "กลุ่มสาระการเรียนรู้",
      role: "teacher",
      roleBadge: "ครูผู้สอน",
      avatar: "วก"
    },
    {
      order: 11,
      id: "P11",
      username: "T11",
      pin: "1234",
      name: "นายธนากร แก้วเคียงคำ",
      position: "ครู",
      department: "กลุ่มสาระการเรียนรู้",
      role: "teacher",
      roleBadge: "ครูผู้สอน",
      avatar: "ธก"
    },
    {
      order: 12,
      id: "P12",
      username: "T12",
      pin: "1234",
      name: "นายพงศธร ศรีคง",
      position: "ครู",
      department: "กลุ่มสาระการเรียนรู้",
      role: "teacher",
      roleBadge: "ครูผู้สอน",
      avatar: "พศ"
    },
    {
      order: 13,
      id: "P13",
      username: "T13",
      pin: "1234",
      name: "นายณัฐวุฒิ สามัคคีมิตร",
      position: "ครู",
      department: "กลุ่มสาระการเรียนรู้",
      role: "teacher",
      roleBadge: "ครูผู้สอน",
      avatar: "ณส"
    },
    {
      order: 14,
      id: "P14",
      username: "T14",
      pin: "1234",
      name: "นางสาวธีรพร ประเสริฐสมบูรณ์",
      position: "ครู",
      department: "กลุ่มสาระการเรียนรู้",
      role: "teacher",
      roleBadge: "ครูผู้สอน",
      avatar: "ธป"
    },
    {
      order: 15,
      id: "P15",
      username: "T15",
      pin: "1234",
      name: "นางสาวนิภาวรรณ หล่ำดี",
      position: "ครู",
      department: "กลุ่มสาระการเรียนรู้",
      role: "teacher",
      roleBadge: "ครูผู้สอน",
      avatar: "นห"
    },
    {
      order: 16,
      id: "P16",
      username: "T16",
      pin: "1234",
      name: "นายณัชภพ เพิ่มผล",
      position: "พี่เลี้ยงเด็กฯ",
      department: "สนับสนุนการสอน",
      role: "teacher",
      roleBadge: "พี่เลี้ยงเด็กฯ",
      avatar: "ณพ"
    },
    {
      order: 17,
      id: "P17",
      username: "T17",
      pin: "1234",
      name: "นายปุณยวีร์ พรมพันธ์",
      position: "ครู",
      department: "กลุ่มสาระการเรียนรู้",
      role: "teacher",
      roleBadge: "ครูผู้สอน",
      avatar: "ปพ"
    }
  ],

  // ตารางที่ 2: Memos & Subjects (เริ่มระบบใหม่ ไม่มีงานตัวอย่างค้าง)
  submissions: [],

  // ตารางที่ 3: Storage Files (พื้นที่เก็บไฟล์แผนการสอนทั้งหมดของโรงเรียน - เริ่มระบบใหม่)
  storageFiles: [],

  // ตารางที่ 4: Logs (ประวัติการทำงานในฐานข้อมูล)
  logs: [
    {
      timestamp: "13 พ.ย. 2569 10:00",
      actor: "System Admin",
      action: "INIT_CLEAN_SYSTEM",
      detail: "ล้างข้อมูลตัวอย่างทั้งหมด เตรียมระบบพร้อมใช้งานจริงสำหรับคณะครูโรงเรียนวัดราษฎร์บำรุง (๑๗ ท่าน)"
    }
  ]
};
