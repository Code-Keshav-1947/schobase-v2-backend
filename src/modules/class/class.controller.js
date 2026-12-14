const services = require("./class.service");
const compareRoles = require("../../utils/compareRoles");
const { ForbiddenError, NotFoundError, BadRequestError } = require("../../utils/errors");
const academicService = require("../academic/academic.service");

const ensureSchoolAdminOwnsSchool = (req, schoolId) => {
  const { role, schoolId: userSchoolId } = req.user;
  if (
    (compareRoles(["school_admin"], role) || compareRoles(["teacher"], role)) &&
    String(userSchoolId) !== String(schoolId)
  ) {
    throw new ForbiddenError("Access denied. You can only access your own school.");
  }
};

const createClass = async (req, res, next) => {
  try {
    const { role, schoolId: userSchoolId } = req.user;
    const { name, schoolId, academicYearId } = req.body;

    if (compareRoles(["school_admin"], role)) {
      ensureSchoolAdminOwnsSchool(req, schoolId);
    }

    const targetSchoolId = compareRoles(["admin"], role) ? schoolId : userSchoolId;
    if (academicYearId) {
      const year = await academicService.getAcademicYearById(academicYearId);
      if (!year) throw new NotFoundError("Academic year not found");
      if (String(year.schoolId) !== String(targetSchoolId)) throw new BadRequestError("Academic year does not belong to the selected school");
    }

    const newClass = await services.createClass({ name, schoolId: targetSchoolId, academicYearId: academicYearId || null });
    res.status(201).json(newClass);
  } catch (error) {
    next(error);
  }
};

const getAllClasses = async (req, res, next) => {
  try {
    const { page, limit, search, academicYearId } = req.query;
    const classes = await services.getAllClasses(
      page ? parseInt(page, 10) : 1,
      limit ? parseInt(limit, 10) : 10,
      search || "",
      academicYearId || undefined
    );
    res.status(200).json(classes);
  } catch (error) {
    next(error);
  }
};

const getClassById = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { role, profileInstanceId } = req.user;
    const classData = await services.getClassById(id);
    if (!classData) {
      throw new NotFoundError("Class not found");
    }

    if (compareRoles(["student"], role)) {
      const student = await services.getStudentForClassAccess(profileInstanceId);
      if (!student || String(student.classId) !== String(classData.id)) {
        throw new ForbiddenError("You can only view your own class");
      }
      return res.status(200).json(classData);
    }

    ensureSchoolAdminOwnsSchool(req, classData.schoolId);

    res.status(200).json(classData);
  } catch (error) {
    next(error);
  }
};

const updateClass = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { name, schoolId, academicYearId } = req.body;
    const { role, schoolId: userSchoolId } = req.user;

    const existingClass = await services.getClassById(id);
    if (!existingClass) {
      throw new NotFoundError("Class not found");
    }

    if (compareRoles(["school_admin"], role)) {
      ensureSchoolAdminOwnsSchool(req, existingClass.schoolId);
      if (String(schoolId) !== String(userSchoolId)) {
        throw new ForbiddenError("You can only update classes for your own school");
      }
    }

    const targetSchoolId = compareRoles(["admin"], role) ? schoolId : userSchoolId;
    if (academicYearId) {
      const year = await academicService.getAcademicYearById(academicYearId);
      if (!year) throw new NotFoundError("Academic year not found");
      if (String(year.schoolId) !== String(targetSchoolId)) throw new BadRequestError("Academic year does not belong to the selected school");
    }

    const updatedClass = await services.updateClass(id, {
      ...(name !== undefined ? { name } : {}),
      schoolId: targetSchoolId,
      ...(academicYearId !== undefined ? { academicYearId: academicYearId || null } : {}),
    });

    res.status(200).json(updatedClass);
  } catch (error) {
    next(error);
  }
};

const deleteClass = async (req, res, next) => {
  try {
    const { id } = req.params;
    const classToDelete = await services.getClassById(id);
    if (!classToDelete) {
      throw new NotFoundError("Class not found");
    }

    ensureSchoolAdminOwnsSchool(req, classToDelete.schoolId);

    await services.deleteClass(id);
    res.status(200).json({ message: "Class deleted successfully" });
  } catch (error) {
    next(error);
  }
};

const getAllClassesForSchool = async (req, res, next) => {
  try {
    const { schoolId } = req.params;
    const { page, limit, search, academicYearId } = req.query;
    ensureSchoolAdminOwnsSchool(req, schoolId);
    const classes = await services.getAllClassesForSchool(
      schoolId,
      page ? parseInt(page, 10) : 1,
      limit ? parseInt(limit, 10) : 10,
      search || "",
      academicYearId || undefined
    );
    res.status(200).json(classes);
  } catch (error) {
    next(error);
  }
};

const getAllClassesForTeacher = async (req, res, next) => {
  try {
    const { teacherId } = req.params;
    const { role, schoolId: userSchoolId } = req.user;
    const { page, limit, search, academicYearId } = req.query;

    if (compareRoles(["school_admin"], role)) {
      const teacher = await services.getTeacherForClassAccess(teacherId);
      if (!teacher || String(teacher.schoolId) !== String(userSchoolId)) {
        throw new ForbiddenError("You can only access classes for teachers in your own school");
      }
    }

    const classes = await services.getAllClassesForTeacher(
      teacherId,
      page ? parseInt(page, 10) : 1,
      limit ? parseInt(limit, 10) : 10,
      search || "",
      academicYearId || undefined
    );
    res.status(200).json(classes);
  } catch (error) {
    next(error);
  }
};

module.exports = {
  createClass,
  getAllClasses,
  getClassById,
  updateClass,
  deleteClass,
  getAllClassesForSchool,
  getAllClassesForTeacher,
};
