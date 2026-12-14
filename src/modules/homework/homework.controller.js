const service = require("./homework.service");
const classService = require("../class/class.service");
const compareRoles = require("../../utils/compareRoles");
const { ForbiddenError, NotFoundError } = require("../../utils/errors");

const ensureSchoolScope = (req, schoolId, message = "Access denied") => {
  const { role, schoolId: userSchoolId } = req.user;
  if ((compareRoles(["school_admin"], role) || compareRoles(["teacher"], role) || compareRoles(["student"], role)) && String(userSchoolId) !== String(schoolId)) {
    throw new ForbiddenError(message);
  }
};

const createHomework = async (req, res, next) => {
  try {
    const { role, schoolId: userSchoolId, userId } = req.user;
    const { title, description, classId, dueDate, resourceUrl, academicYearId, termId } = req.body;

    const classData = await classService.getClassById(classId);
    if (!classData) throw new NotFoundError("Class not found");

    if (compareRoles(["school_admin", "teacher"], role)) {
      ensureSchoolScope(req, classData.schoolId, "You can only create homework for your own school");
    }

    const homework = await service.createHomework({
      title,
      description,
      classId,
      dueDate,
      resourceUrl,
      schoolId: compareRoles(["admin"], role) ? classData.schoolId : userSchoolId,
      createdBy: userId,
      academicYearId: academicYearId || undefined,
      termId: termId || undefined,
    });

    // Notify students in the class (best-effort; do not fail creation)
    try {
      await service.notifyClassStudents({
        classId: homework.classId,
        schoolId: homework.schoolId,
        createdBy: userId,
        title: `New homework: ${homework.title}`,
        message: `${classData.name}: ${homework.title}${homework.dueDate ? ` (Due ${new Date(homework.dueDate).toISOString().slice(0,10)})` : ""}`,
      });
    } catch (notifyErr) {
      console.error(JSON.stringify({ event: "homework.notify_failed", message: notifyErr?.message || String(notifyErr) }));
    }

    res.status(201).json(homework);
  } catch (error) {
    next(error);
  }
};

const getHomework = async (req, res, next) => {
  try {
    const { role, schoolId: userSchoolId, profileInstanceId } = req.user;
    const { page, limit, search, classId, academicYearId, termId } = req.query;

    let schoolId;
    let effectiveClassId = classId || undefined;
    let studentId = null;

    if (compareRoles(["student"], role)) {
      const student = await classService.getStudentForClassAccess(profileInstanceId);
      if (!student || !student.classId) {
        return res.status(200).json({ homeworks: [], meta: { total: 0, page: 1, limit: 10, totalPages: 0 } });
      }
      schoolId = student.schoolId;
      effectiveClassId = student.classId;
      studentId = profileInstanceId;
    } else if (compareRoles(["school_admin", "teacher"], role)) {
      schoolId = userSchoolId;
      if (classId) {
        const cls = await classService.getClassById(classId);
        if (!cls) throw new NotFoundError("Class not found");
        ensureSchoolScope(req, cls.schoolId, "You can only view homework for your own school");
      }
    } else if (compareRoles(["admin"], role)) {
      if (req.query.schoolId) schoolId = req.query.schoolId;
    }

    const result = await service.listHomework({
      page: page ? parseInt(page, 10) : 1,
      limit: limit ? parseInt(limit, 10) : 10,
      search: search || "",
      schoolId,
      classId: effectiveClassId,
      academicYearId: academicYearId || undefined,
      termId: termId || undefined,
      studentId,
    });
    res.status(200).json(result);
  } catch (error) {
    next(error);
  }
};

const getHomeworkById = async (req, res, next) => {
  try {
    const { role, schoolId: userSchoolId, profileInstanceId } = req.user;
    const homework = await service.getHomeworkById(req.params.id, { studentId: compareRoles(["student"], role) ? profileInstanceId : null });
    if (!homework) throw new NotFoundError("Homework not found");

    if (compareRoles(["student"], role)) {
      const student = await classService.getStudentForClassAccess(profileInstanceId);
      if (!student || String(student.classId) !== String(homework.classId)) {
        throw new ForbiddenError("You can only view homework for your own class");
      }
      const sub = Array.isArray(homework.submissions) ? homework.submissions[0] : null;
      const { submissions, ...rest } = homework;
      return res.status(200).json({ ...rest, mySubmission: sub || null });
    }

    if (compareRoles(["school_admin", "teacher"], role)) {
      ensureSchoolScope(req, homework.schoolId, "You can only view homework for your own school");
    }

    res.status(200).json(homework);
  } catch (error) {
    next(error);
  }
};

const updateHomework = async (req, res, next) => {
  try {
    const { role, schoolId: userSchoolId } = req.user;
    const existing = await service.getHomeworkById(req.params.id);
    if (!existing) throw new NotFoundError("Homework not found");

    if (compareRoles(["school_admin", "teacher"], role)) {
      ensureSchoolScope(req, existing.schoolId, "You can only update homework for your own school");
    }

    const payload = { ...req.body };
    let targetSchoolId = existing.schoolId;
    if (payload.classId) {
      const cls = await classService.getClassById(payload.classId);
      if (!cls) throw new NotFoundError("Class not found");
      if (compareRoles(["school_admin", "teacher"], role)) {
        ensureSchoolScope(req, cls.schoolId, "You can only move homework to a class in your own school");
      }
      targetSchoolId = cls.schoolId;
    }

    const updated = await service.updateHomework(req.params.id, {
      ...payload,
      schoolId: compareRoles(["admin"], role) ? targetSchoolId : userSchoolId,
    });
    res.status(200).json(updated);
  } catch (error) {
    next(error);
  }
};

const deleteHomework = async (req, res, next) => {
  try {
    const { role } = req.user;
    const existing = await service.getHomeworkById(req.params.id);
    if (!existing) throw new NotFoundError("Homework not found");

    if (compareRoles(["school_admin", "teacher"], role)) {
      ensureSchoolScope(req, existing.schoolId, "You can only delete homework for your own school");
    }

    const result = await service.deleteHomework(req.params.id);
    res.status(200).json(result);
  } catch (error) {
    next(error);
  }
};

const upsertMySubmission = async (req, res, next) => {
  try {
    const { role, profileInstanceId } = req.user;
    if (!compareRoles(["student"], role)) throw new ForbiddenError("Only students can submit homework");

    const homework = await service.getHomeworkById(req.params.id);
    if (!homework) throw new NotFoundError("Homework not found");

    const student = await classService.getStudentForClassAccess(profileInstanceId);
    if (!student || String(student.classId) !== String(homework.classId)) {
      throw new ForbiddenError("You can only submit homework for your own class");
    }

    const submission = await service.upsertSubmission({
      homeworkId: homework.id,
      studentId: profileInstanceId,
      completed: req.body.completed,
      note: req.body.note,
    });
    res.status(200).json(submission);
  } catch (error) {
    next(error);
  }
};

const listSubmissions = async (req, res, next) => {
  try {
    const { role } = req.user;
    const homework = await service.getHomeworkById(req.params.id);
    if (!homework) throw new NotFoundError("Homework not found");
    if (compareRoles(["school_admin", "teacher"], role)) {
      ensureSchoolScope(req, homework.schoolId, "You can only view submissions for your own school");
    }
    const { page, limit } = req.query;
    const result = await service.listSubmissions({
      homeworkId: homework.id,
      page: page ? parseInt(page, 10) : 1,
      limit: limit ? parseInt(limit, 10) : 10,
    });
    res.status(200).json(result);
  } catch (error) {
    next(error);
  }
};

module.exports = { createHomework, getHomework, getHomeworkById, updateHomework, deleteHomework, upsertMySubmission, listSubmissions };
