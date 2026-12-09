const service = require("./school-admin.service");
const compareRoles = require("../../utils/compareRoles");
const { ForbiddenError, NotFoundError } = require("../../utils/errors");

const ensureSameSchool = (req, schoolId) => {
  const { role, schoolId: userSchoolId } = req.user;
  if (compareRoles(["school_admin"], role) && String(userSchoolId) !== String(schoolId)) {
    throw new ForbiddenError("Access denied. You can only access your own school.");
  }
};

const getAllSchoolAdmins = async (req, res, next) => {
  try {
    const { page, limit, search } = req.query;
    const { role, schoolId } = req.user;

    const result = compareRoles(["admin"], role)
      ? await service.getAllSchoolAdmins(
          page ? parseInt(page, 10) : 1,
          limit ? parseInt(limit, 10) : 10,
          search || ""
        )
      : await service.getSchoolAdminsBySchoolId(
          schoolId,
          page ? parseInt(page, 10) : 1,
          limit ? parseInt(limit, 10) : 10,
          search || ""
        );

    res.status(200).json(result);
  } catch (error) {
    next(error);
  }
};

const getSchoolAdminById = async (req, res, next) => {
  try {
    const admin = await service.getSchoolAdminById(req.params.id);
    if (!admin) throw new NotFoundError("School admin not found");
    ensureSameSchool(req, admin.schoolId);
    res.status(200).json(admin);
  } catch (error) {
    next(error);
  }
};

const createSchoolAdmin = async (req, res, next) => {
  try {
    const admin = await service.createSchoolAdmin(req.body);
    res.status(201).json(admin);
  } catch (error) {
    next(error);
  }
};

const updateSchoolAdmin = async (req, res, next) => {
  try {
    const existing = await service.getSchoolAdminById(req.params.id);
    if (!existing) throw new NotFoundError("School admin not found");

    ensureSameSchool(req, existing.schoolId);

    const { role, schoolId } = req.user;
    if (
      compareRoles(["school_admin"], role) &&
      req.body.schoolId &&
      String(req.body.schoolId) !== String(schoolId)
    ) {
      throw new ForbiddenError("You can only update school admins for your own school");
    }

    const admin = await service.updateSchoolAdmin(req.params.id, req.body);
    res.status(200).json(admin);
  } catch (error) {
    next(error);
  }
};

const deleteSchoolAdmin = async (req, res, next) => {
  try {
    const existing = await service.getSchoolAdminById(req.params.id);
    if (!existing) throw new NotFoundError("School admin not found");
    await service.deleteSchoolAdmin(req.params.id);
    res.status(200).json({ message: "School admin deleted successfully" });
  } catch (error) {
    next(error);
  }
};

const getSchoolAdminsBySchoolId = async (req, res, next) => {
  try {
    const { schoolId } = req.params;
    const { page, limit, search } = req.query;
    ensureSameSchool(req, schoolId);

    const admins = await service.getSchoolAdminsBySchoolId(
      schoolId,
      page ? parseInt(page, 10) : 1,
      limit ? parseInt(limit, 10) : 10,
      search || ""
    );
    res.status(200).json(admins);
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getAllSchoolAdmins,
  getSchoolAdminById,
  createSchoolAdmin,
  updateSchoolAdmin,
  deleteSchoolAdmin,
  getSchoolAdminsBySchoolId,
};
