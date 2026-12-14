const schoolService = require("./school.service");
const compareRoles = require("../../utils/compareRoles");
const { ForbiddenError, NotFoundError } = require("../../utils/errors");

const getAllSchools = async (req, res, next) => {
  try {
    const { page, limit, search } = req.query;
    const schools = await schoolService.getAllSchools(
      page ? parseInt(page, 10) : 1,
      limit ? parseInt(limit, 10) : 10,
      search || ""
    );
    res.status(200).json(schools);
  } catch (error) {
    next(error);
  }
};

const createSchool = async (req, res, next) => {
  try {
    const school = await schoolService.createSchool(req.body);
    res.status(201).json(school);
  } catch (error) {
    next(error);
  }
};

const getSchoolById = async (req, res, next) => {
  try {
    const { role, schoolId } = req.user;
    const { id } = req.params;

    if (!compareRoles(["admin"], role) && String(schoolId) !== String(id)) {
      throw new ForbiddenError("Access denied");
    }

    const school = await schoolService.getSchoolById(id);
    if (!school) {
      throw new NotFoundError("School not found");
    }

    res.status(200).json(school);
  } catch (error) {
    next(error);
  }
};

const updateSchool = async (req, res, next) => {
  try {
    const { role, schoolId } = req.user;
    const { id } = req.params;

    if (!compareRoles(["admin"], role) && String(schoolId) !== String(id)) {
      throw new ForbiddenError("Access denied");
    }

    const existing = await schoolService.getSchoolById(id);
    if (!existing) {
      throw new NotFoundError("School not found");
    }

    const school = await schoolService.updateSchool(id, req.body);
    res.status(200).json(school);
  } catch (error) {
    next(error);
  }
};

const deleteSchool = async (req, res, next) => {
  try {
    const { id } = req.params;
    const existing = await schoolService.getSchoolById(id);
    if (!existing) {
      throw new NotFoundError("School not found");
    }
    await schoolService.deleteSchool(id);
    res.status(200).json({
      message: "School deleted successfully",
    });
  } catch (error) {
    if (error?.code === "P2003") {
      error.statusCode = 409;
      error.message = "Cannot delete this school because it still has related records (admins, teachers, students, classes, fees, or other school data). Remove or reassign them first.";
    }
    next(error);
  }
};

module.exports = {
  createSchool,
  getSchoolById,
  updateSchool,
  deleteSchool,
  getAllSchools,
};
