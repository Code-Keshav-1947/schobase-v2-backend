const service = require("./attendance.service");
const classService = require("../class/class.service");
const studentService = require("../student/student.service");
const compareRoles = require("../../utils/compareRoles");
const { ForbiddenError, NotFoundError, BadRequestError } = require("../../utils/errors");

const ensureSchoolScope = (req, schoolId, message = "Access denied") => {
  const { role, schoolId: userSchoolId } = req.user;
  if ((compareRoles(["school_admin"], role) || compareRoles(["teacher"], role)) && String(userSchoolId) !== String(schoolId)) {
    throw new ForbiddenError(message);
  }
};

const markAttendance = async (req, res, next) => {
  try {
    const { classId, date, records, academicYearId, termId } = req.body;
    const { role, schoolId: userSchoolId, userId } = req.user;

    const classData = await classService.getClassById(classId);
    if (!classData) throw new NotFoundError("Class not found");
    if (compareRoles(["school_admin", "teacher"], role)) {
      ensureSchoolScope(req, classData.schoolId, "You can only mark attendance for your own school");
    }

    const result = await service.markClassAttendance({
      classId,
      date,
      records,
      markedBy: userId,
      schoolScope: compareRoles(["admin"], role) ? null : userSchoolId,
      academicYearId: academicYearId || undefined,
      termId: termId || undefined,
    });
    res.status(201).json(result);
  } catch (error) {
    next(error);
  }
};

const getAttendance = async (req, res, next) => {
  try {
    const { role, schoolId: userSchoolId, profileInstanceId } = req.user;
    const { page, limit, date, classId, studentId, status, academicYearId, termId } = req.query;

    // Student: only own attendance
    if (compareRoles(["student"], role)) {
      const result = await service.listAttendance({
        page: page ? parseInt(page, 10) : 1,
        limit: limit ? parseInt(limit, 10) : 10,
        date: date || undefined,
        classId: classId || undefined,
        status: status || undefined,
        studentId: profileInstanceId,
        academicYearId: academicYearId || undefined,
        termId: termId || undefined,
      });
      return res.status(200).json(result);
    }

    // Teacher/school admin: scope to own school
    let schoolId;
    if (compareRoles(["teacher", "school_admin"], role)) {
      schoolId = userSchoolId;
      if (classId) {
        const cls = await classService.getClassById(classId);
        if (!cls) throw new NotFoundError("Class not found");
        ensureSchoolScope(req, cls.schoolId, "You can only view attendance for your own school");
      }
      if (studentId) {
        const student = await studentService.getStudentById(studentId);
        if (!student) throw new NotFoundError("Student not found");
        ensureSchoolScope(req, student.schoolId, "You can only view attendance for your own school");
      }
    } else if (compareRoles(["admin"], role)) {
      if (req.query.schoolId) schoolId = req.query.schoolId;
    }

    const result = await service.listAttendance({
      page: page ? parseInt(page, 10) : 1,
      limit: limit ? parseInt(limit, 10) : 10,
      date: date || undefined,
      classId: classId || undefined,
      studentId: studentId || undefined,
      schoolId,
      status: status || undefined,
      academicYearId: academicYearId || undefined,
      termId: termId || undefined,
    });
    res.status(200).json(result);
  } catch (error) {
    next(error);
  }
};

const getClassAttendanceByDate = async (req, res, next) => {
  try {
    const { classId } = req.params;
    const { date } = req.query;
    const { role, schoolId: userSchoolId } = req.user;
    if (!date) throw new BadRequestError("date query parameter is required (YYYY-MM-DD)");

    const classData = await classService.getClassById(classId);
    if (!classData) throw new NotFoundError("Class not found");
    if (compareRoles(["teacher", "school_admin"], role)) {
      ensureSchoolScope(req, classData.schoolId, "You can only view attendance for your own school");
    }

    const result = await service.getAttendanceForClassByDate({
      classId,
      date,
      schoolScope: compareRoles(["admin"], role) ? null : userSchoolId,
    });
    res.status(200).json(result);
  } catch (error) {
    next(error);
  }
};

const getAnalytics = async (req, res, next) => {
  try {
    const { role, schoolId: userSchoolId, profileInstanceId } = req.user;
    const { classId, studentId, from, to, academicYearId, termId } = req.query;

    if (compareRoles(["student"], role)) {
      const result = await service.getAttendanceAnalytics({
        classId: classId || undefined,
        studentId: profileInstanceId,
        from: from || undefined,
        to: to || undefined,
        academicYearId: academicYearId || undefined,
        termId: termId || undefined,
      });
      return res.status(200).json(result);
    }

    let schoolId;
    if (compareRoles(["teacher", "school_admin"], role)) {
      schoolId = userSchoolId;
      if (classId) {
        const cls = await classService.getClassById(classId);
        if (!cls) throw new NotFoundError("Class not found");
        ensureSchoolScope(req, cls.schoolId, "You can only view attendance for your own school");
      }
      if (studentId) {
        const student = await studentService.getStudentById(studentId);
        if (!student) throw new NotFoundError("Student not found");
        ensureSchoolScope(req, student.schoolId, "You can only view attendance for your own school");
      }
    } else if (compareRoles(["admin"], role)) {
      if (req.query.schoolId) schoolId = req.query.schoolId;
    }

    const result = await service.getAttendanceAnalytics({
      schoolId,
      classId: classId || undefined,
      studentId: studentId || undefined,
      from: from || undefined,
      to: to || undefined,
      academicYearId: academicYearId || undefined,
      termId: termId || undefined,
    });
    res.status(200).json(result);
  } catch (error) {
    next(error);
  }
};

module.exports = {
  markAttendance,
  getAttendance,
  getClassAttendanceByDate,
  getAnalytics,
};
