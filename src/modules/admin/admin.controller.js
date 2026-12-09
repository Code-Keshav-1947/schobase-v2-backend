const service = require("./admin.service");
const { NotFoundError } = require("../../utils/errors");

const getAllAdmins = async (req, res, next) => {
  try {
    const { page, limit, search } = req.query;
    const admins = await service.getAllAdmins(
      page ? parseInt(page, 10) : 1,
      limit ? parseInt(limit, 10) : 10,
      search || ""
    );
    res.status(200).json(admins);
  } catch (error) {
    next(error);
  }
};

const getAdminById = async (req, res, next) => {
  try {
    const admin = await service.getAdminById(req.params.id);
    if (!admin) throw new NotFoundError("Admin not found");
    res.status(200).json(admin);
  } catch (error) {
    next(error);
  }
};

const createAdmin = async (req, res, next) => {
  try {
    const admin = await service.createAdmin(req.body);
    res.status(201).json(admin);
  } catch (error) {
    next(error);
  }
};

const updateAdmin = async (req, res, next) => {
  try {
    const existing = await service.getAdminById(req.params.id);
    if (!existing) throw new NotFoundError("Admin not found");
    const admin = await service.updateAdmin(req.params.id, req.body);
    res.status(200).json(admin);
  } catch (error) {
    next(error);
  }
};

const deleteAdmin = async (req, res, next) => {
  try {
    const existing = await service.getAdminById(req.params.id);
    if (!existing) throw new NotFoundError("Admin not found");
    await service.deleteAdmin(req.params.id);
    res.status(200).json({ message: "Admin deleted successfully" });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getAllAdmins,
  getAdminById,
  createAdmin,
  updateAdmin,
  deleteAdmin,
};
