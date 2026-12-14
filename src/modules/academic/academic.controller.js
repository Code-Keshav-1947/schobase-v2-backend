const service = require("./academic.service");
const compareRoles = require("../../utils/compareRoles");
const { ForbiddenError, BadRequestError } = require("../../utils/errors");

const ensureSchoolScope = (req, schoolId) => {
  const { role, schoolId: userSchoolId } = req.user;
  if ((compareRoles(["school_admin"], role) || compareRoles(["teacher"], role)) && String(userSchoolId) !== String(schoolId)) {
    throw new ForbiddenError("Access denied");
  }
};

const listYears = async (req, res, next) => {
  try {
    const { role, schoolId: userSchoolId } = req.user;
    const schoolId = compareRoles(["admin"], role) ? (req.query.schoolId || "") : userSchoolId;
    if (!schoolId) throw new BadRequestError("schoolId is required");
    ensureSchoolScope(req, schoolId);
    const result = await service.listAcademicYears({ schoolId, page: req.query.page, limit: req.query.limit, search: req.query.search || "" });
    res.status(200).json(result);
  } catch (e) { next(e); }
};

const getYear = async (req, res, next) => {
  try {
    const year = await service.getAcademicYearById(req.params.id);
    if (!year) return res.status(404).json({ status: "fail", message: "Academic year not found" });
    ensureSchoolScope(req, year.schoolId);
    res.status(200).json(year);
  } catch (e) { next(e); }
};

const createYear = async (req, res, next) => {
  try {
    const { role, schoolId: userSchoolId } = req.user;
    const schoolId = compareRoles(["admin"], role) ? req.body.schoolId : userSchoolId;
    if (compareRoles(["school_admin"], role)) ensureSchoolScope(req, schoolId);
    const year = await service.createAcademicYear({ ...req.body, schoolId });
    res.status(201).json(year);
  } catch (e) { next(e); }
};

const updateYear = async (req, res, next) => {
  try {
    const existing = await service.getAcademicYearById(req.params.id);
    if (!existing) return res.status(404).json({ status: "fail", message: "Academic year not found" });
    ensureSchoolScope(req, existing.schoolId);
    const year = await service.updateAcademicYear(req.params.id, req.body);
    res.status(200).json(year);
  } catch (e) { next(e); }
};

const deleteYear = async (req, res, next) => {
  try {
    const existing = await service.getAcademicYearById(req.params.id);
    if (!existing) return res.status(404).json({ status: "fail", message: "Academic year not found" });
    ensureSchoolScope(req, existing.schoolId);
    const result = await service.deleteAcademicYear(req.params.id);
    res.status(200).json(result);
  } catch (e) { next(e); }
};

const listTerms = async (req, res, next) => {
  try {
    const { role, schoolId: userSchoolId } = req.user;
    let { schoolId, academicYearId } = req.query;
    if (!compareRoles(["admin"], role)) schoolId = userSchoolId;
    if (academicYearId) {
      const year = await service.getAcademicYearById(academicYearId);
      if (!year) return res.status(404).json({ status: "fail", message: "Academic year not found" });
      ensureSchoolScope(req, year.schoolId);
      schoolId = year.schoolId;
    }
    if (!schoolId) throw new BadRequestError("schoolId or academicYearId is required");
    ensureSchoolScope(req, schoolId);
    const result = await service.listTerms({ schoolId, academicYearId: academicYearId || undefined, page: req.query.page, limit: req.query.limit });
    res.status(200).json(result);
  } catch (e) { next(e); }
};

const getTerm = async (req, res, next) => {
  try {
    const term = await service.getTermById(req.params.id);
    if (!term) return res.status(404).json({ status: "fail", message: "Term not found" });
    ensureSchoolScope(req, term.schoolId);
    res.status(200).json(term);
  } catch (e) { next(e); }
};

const createTerm = async (req, res, next) => {
  try {
    const { role, schoolId: userSchoolId } = req.user;
    const schoolId = compareRoles(["admin"], role) ? req.body.schoolId : userSchoolId;
    if (compareRoles(["school_admin"], role)) ensureSchoolScope(req, schoolId);
    const term = await service.createTerm({ ...req.body, schoolId });
    res.status(201).json(term);
  } catch (e) { next(e); }
};

const updateTerm = async (req, res, next) => {
  try {
    const existing = await service.getTermById(req.params.id);
    if (!existing) return res.status(404).json({ status: "fail", message: "Term not found" });
    ensureSchoolScope(req, existing.schoolId);
    const term = await service.updateTerm(req.params.id, req.body);
    res.status(200).json(term);
  } catch (e) { next(e); }
};

const deleteTerm = async (req, res, next) => {
  try {
    const existing = await service.getTermById(req.params.id);
    if (!existing) return res.status(404).json({ status: "fail", message: "Term not found" });
    ensureSchoolScope(req, existing.schoolId);
    const result = await service.deleteTerm(req.params.id);
    res.status(200).json(result);
  } catch (e) { next(e); }
};

module.exports = { listYears, getYear, createYear, updateYear, deleteYear, listTerms, getTerm, createTerm, updateTerm, deleteTerm };