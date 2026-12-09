const service = require("./teacher.service");
const compareRoles = require("../../utils/compareRoles");
const { ForbiddenError, NotFoundError } = require("../../utils/errors");

const getAllTeachers = async (req, res, next) => {
  try {
    const { page, limit, search } = req.query;
    const { role, schoolId } = req.user;

    if (compareRoles(["admin"], role)) {
      const teachers = await service.getAllTeachers(
        parseInt(page, 10) || 1,
        parseInt(limit, 10) || 10,
        search || ""
      );
      return res.status(200).json(teachers);
    }

    if (compareRoles(["school_admin"], role)) {
      const teachers = await service.getTeachersBySchoolId(
        schoolId,
        parseInt(page, 10) || 1,
        parseInt(limit, 10) || 10,
        search || ""
      );
      return res.status(200).json(teachers);
    }

    throw new ForbiddenError("Access denied");
  } catch (error) {
    next(error);
  }
};

const createTeacher = async (req, res, next) => {
  try {
    const { role, schoolId } = req.user;

    if (compareRoles(["school_admin"], role) && req.body.schoolId !== schoolId) {
      throw new ForbiddenError("You can only create teachers for your own school");
    }

    const teacher = await service.createTeacher(req.body);
    return res.status(201).json(teacher);
  } catch (error) {
    next(error);
  }
};

const getTeacherById = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { role, schoolId } = req.user;

    const teacher = await service.getTeacherById(id);
    if (!teacher) {
      throw new NotFoundError("Teacher not found");
    }

    if (compareRoles(["school_admin"], role) && teacher.schoolId !== schoolId) {
      throw new ForbiddenError("Access denied");
    }

    if (!compareRoles(["admin", "school_admin"], role)) {
      throw new ForbiddenError("Access denied");
    }

    return res.status(200).json(teacher);
  } catch (error) {
    next(error);
  }
};

const updateTeacher = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { role, schoolId } = req.user;

    const existingTeacher = await service.getTeacherById(id);
    if (!existingTeacher) {
      throw new NotFoundError("Teacher not found");
    }

    if (
      compareRoles(["school_admin"], role) &&
      existingTeacher.schoolId !== schoolId
    ) {
      throw new ForbiddenError("Access denied");
    }

    if (
      compareRoles(["school_admin"], role) &&
      req.body.schoolId &&
      req.body.schoolId !== schoolId
    ) {
      throw new ForbiddenError("You can only update teachers for your own school");
    }

    const teacher = await service.updateTeacher(id, req.body);
    return res.status(200).json(teacher);
  } catch (error) {
    next(error);
  }
};

const deleteTeacher = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { role, schoolId } = req.user;

    const existingTeacher = await service.getTeacherById(id);
    if (!existingTeacher) {
      throw new NotFoundError("Teacher not found");
    }

    if (
      compareRoles(["school_admin"], role) &&
      existingTeacher.schoolId !== schoolId
    ) {
      throw new ForbiddenError("Access denied");
    }

    await service.deleteTeacher(id);
    return res.status(200).json({ message: "Teacher deleted successfully" });
  } catch (error) {
    next(error);
  }
};

const getTeachersBySchoolId = async (req, res, next) => {
  try {
    const { schoolId: requestedSchoolId } = req.params;
    const { role, schoolId } = req.user;
    const { page, limit, search } = req.query;

    if (
      compareRoles(["school_admin"], role) &&
      String(schoolId) !== String(requestedSchoolId)
    ) {
      throw new ForbiddenError("You can only access teachers for your own school");
    }

    const teachers = await service.getTeachersBySchoolId(
      requestedSchoolId,
      parseInt(page, 10) || 1,
      parseInt(limit, 10) || 10,
      search || ""
    );
    return res.status(200).json(teachers);
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getAllTeachers,
  createTeacher,
  getTeacherById,
  updateTeacher,
  deleteTeacher,
  getTeachersBySchoolId,
};
