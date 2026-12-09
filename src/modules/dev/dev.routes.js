const router = require("express").Router();
const db = require("../prisma/db");
const { hashPassword } = require("../../utils/password");
const { BadRequestError } = require("../../utils/errors");

const DEFAULTS = {
  password: "Password123!",
  school: {
    name: "Test School",
    address: "123 Test Street",
    email: "test-school@example.com",
    phone: "9999999999",
  },
  className: "Class A",
};

async function ensureSchool() {
  let school = await db.school.findUnique({ where: { email: DEFAULTS.school.email } });
  if (!school) school = await db.school.create({ data: DEFAULTS.school });
  return school;
}

async function ensureClass(schoolId) {
  let cls = await db.class.findFirst({ where: { name: DEFAULTS.className, schoolId } });
  if (!cls) cls = await db.class.create({ data: { name: DEFAULTS.className, schoolId } });
  return cls;
}

async function ensureUserWithProfile({ email, username, role, profileKey, profileData }) {
  const existing = await db.user.findFirst({
    where: { OR: [{ email }, { username }] },
    select: { id: true, email: true, username: true, role: true },
  });
  if (existing) return { created: false, user: existing };

  const hashedPassword = await hashPassword(DEFAULTS.password);
  return await db.$transaction(async (tx) => {
    const user = await tx.user.create({
      data: { email, username, password: hashedPassword, role },
      select: { id: true, email: true, username: true, role: true },
    });
    const profile = await tx[profileKey].create({ data: { userId: user.id, ...profileData } });
    return { created: true, user, profile };
  });
}

// DUMMY ROUTES FOR LOCAL TESTING (no auth). Remove before production.
router.post("/seed", async (req, res, next) => {
  try {
    const school = await ensureSchool();
    const cls = await ensureClass(school.id);

    const admin = await ensureUserWithProfile({ email: "admin@test.com", username: "admin_test", role: "ADMIN", profileKey: "admin", profileData: {} });
    const schoolAdmin = await ensureUserWithProfile({ email: "schooladmin@test.com", username: "schooladmin_test", role: "SCHOOL_ADMIN", profileKey: "schoolAdmin", profileData: { schoolId: school.id } });
    const teacher = await ensureUserWithProfile({ email: "teacher@test.com", username: "teacher_test", role: "TEACHER", profileKey: "teacher", profileData: { schoolId: school.id } });
    const student = await ensureUserWithProfile({ email: "student@test.com", username: "student_test", role: "STUDENT", profileKey: "student", profileData: { schoolId: school.id, classId: cls.id, name: "Test Student" } });

    res.status(201).json({
      message: "Dummy test data ready",
      credentials: {
        password: DEFAULTS.password,
        admin: { identifier: "admin@test.com" },
        schoolAdmin: { identifier: "schooladmin@test.com" },
        teacher: { identifier: "teacher@test.com" },
        student: { identifier: "student@test.com" },
      },
      ids: {
        schoolId: school.id,
        classId: cls.id,
        adminUserId: admin.user.id,
        schoolAdminUserId: schoolAdmin.user.id,
        teacherUserId: teacher.user.id,
        studentUserId: student.user.id,
      },
      created: { admin: admin.created, schoolAdmin: schoolAdmin.created, teacher: teacher.created, student: student.created },
    });
  } catch (error) { next(error); }
});

router.post("/create-admin", async (req, res, next) => {
  try {
    const { email, username, password = DEFAULTS.password } = req.body || {};
    if (!email || !username) throw new BadRequestError("email and username are required");
    const hashedPassword = await hashPassword(password);
    const result = await db.$transaction(async (tx) => {
      const user = await tx.user.create({ data: { email, username, password: hashedPassword, role: "ADMIN" }, select: { id: true, email: true, username: true, role: true } });
      const profile = await tx.admin.create({ data: { userId: user.id } });
      return { user, profile };
    });
    res.status(201).json({ ...result, credentials: { identifier: email, password } });
  } catch (error) { next(error); }
});

router.post("/create-school-admin", async (req, res, next) => {
  try {
    const { email, username, password = DEFAULTS.password, schoolId } = req.body || {};
    if (!email || !username || !schoolId) throw new BadRequestError("email, username, schoolId are required");
    const hashedPassword = await hashPassword(password);
    const result = await db.$transaction(async (tx) => {
      const user = await tx.user.create({ data: { email, username, password: hashedPassword, role: "SCHOOL_ADMIN" }, select: { id: true, email: true, username: true, role: true } });
      const profile = await tx.schoolAdmin.create({ data: { userId: user.id, schoolId } });
      return { user, profile };
    });
    res.status(201).json({ ...result, credentials: { identifier: email, password } });
  } catch (error) { next(error); }
});

router.post("/create-teacher", async (req, res, next) => {
  try {
    const { email, username, password = DEFAULTS.password, schoolId } = req.body || {};
    if (!email || !username || !schoolId) throw new BadRequestError("email, username, schoolId are required");
    const hashedPassword = await hashPassword(password);
    const result = await db.$transaction(async (tx) => {
      const user = await tx.user.create({ data: { email, username, password: hashedPassword, role: "TEACHER" }, select: { id: true, email: true, username: true, role: true } });
      const profile = await tx.teacher.create({ data: { userId: user.id, schoolId } });
      return { user, profile };
    });
    res.status(201).json({ ...result, credentials: { identifier: email, password } });
  } catch (error) { next(error); }
});

router.post("/create-student", async (req, res, next) => {
  try {
    const { email, username, password = DEFAULTS.password, schoolId, classId, name = "Test Student" } = req.body || {};
    if (!email || !username || !schoolId || !classId) throw new BadRequestError("email, username, schoolId, classId are required");
    const hashedPassword = await hashPassword(password);
    const result = await db.$transaction(async (tx) => {
      const user = await tx.user.create({ data: { email, username, password: hashedPassword, role: "STUDENT" }, select: { id: true, email: true, username: true, role: true } });
      const profile = await tx.student.create({ data: { userId: user.id, schoolId, classId, name } });
      return { user, profile };
    });
    res.status(201).json({ ...result, credentials: { identifier: email, password } });
  } catch (error) { next(error); }
});

module.exports = router;
