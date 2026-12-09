const services = require("./student.service");
const classService = require("../class/class.service");
const compareRoles = require("../../utils/compareRoles");
const { ForbiddenError, NotFoundError } = require("../../utils/errors");

const ensureSameSchool = (req, schoolId, message) => {
  const { role, schoolId: userSchoolId } = req.user;
  if (
    (compareRoles(["school_admin"], role) || compareRoles(["teacher"], role)) &&
    String(userSchoolId) !== String(schoolId)
  ) {
    throw new ForbiddenError(message);
  }
};

const getAllStudents = async (req, res, next) => {
  try {
    const { page, limit, search } = req.query;
    const students = await services.getAllStudents(
      page ? parseInt(page, 10) : 1,
      limit ? parseInt(limit, 10) : 10,
      search || ""
    );
    res.status(200).json(students);
  } catch (error) {
    next(error);
  }
};

const getStudentById = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { role, profileInstanceId } = req.user;

    const student = await services.getStudentById(id);
    if (!student) {
      throw new NotFoundError("Student not found");
    }

    if (compareRoles(["student"], role) && String(profileInstanceId) !== String(id)) {
      throw new ForbiddenError("You are not authorized to view this student's details");
    }

    ensureSameSchool(
      req,
      student.schoolId,
      "You are not authorized to view this student's details"
    );

    res.status(200).json(student);
  } catch (error) {
    next(error);
  }
};

const createStudent = async (req, res, next) => {
  try {
    const studentData = req.body;
    const { role, schoolId } = req.user;

    if ((compareRoles(["school_admin"], role) || compareRoles(["teacher"], role)) && String(schoolId) !== String(studentData.schoolId)) {
      throw new ForbiddenError("You can only create students for your own school");
    }

    const student = await services.createStudent(studentData);
    res.status(201).json(student);
  } catch (error) {
    next(error);
  }
};

const updateStudent = async (req, res, next) => {
  try {
    const { id } = req.params;
    const studentData = req.body;
    const { role, schoolId } = req.user;

    const student = await services.getStudentById(id);
    if (!student) {
      throw new NotFoundError("Student not found");
    }

    ensureSameSchool(
      req,
      student.schoolId,
      "You are not authorized to update this student's details"
    );

    if (
      (compareRoles(["school_admin"], role) || compareRoles(["teacher"], role)) &&
      studentData.schoolId &&
      String(studentData.schoolId) !== String(schoolId)
    ) {
      throw new ForbiddenError("You can only update students for your own school");
    }

    const updatedStudent = await services.updateStudent(id, studentData);
    res.status(200).json(updatedStudent);
  } catch (error) {
    next(error);
  }
};

const deleteStudent = async (req, res, next) => {
  try {
    const { id } = req.params;
    const student = await services.getStudentById(id);
    if (!student) {
      throw new NotFoundError("Student not found");
    }

    ensureSameSchool(
      req,
      student.schoolId,
      "You are not authorized to delete this student"
    );

    await services.deleteStudent(id);
    res.status(200).json({ message: "Student deleted successfully" });
  } catch (error) {
    next(error);
  }
};

const getStudentsBySchoolId = async (req, res, next) => {
  try {
    const { schoolId } = req.params;
    const { page, limit, search } = req.query;
    ensureSameSchool(
      req,
      schoolId,
      "You are not authorized to view students from this school"
    );

    const students = await services.getStudentsBySchoolId(
      schoolId,
      page ? parseInt(page, 10) : 1,
      limit ? parseInt(limit, 10) : 10,
      search || ""
    );
    res.status(200).json(students);
  } catch (error) {
    next(error);
  }
};

const getStudentsByClassId = async (req, res, next) => {
  try {
    const { classId } = req.params;
    const { page, limit, search } = req.query;
    const classData = await classService.getClassById(classId);
    if (!classData) {
      throw new NotFoundError("Class not found");
    }

    ensureSameSchool(
      req,
      classData.schoolId,
      "You are not authorized to view students from this class"
    );

    const students = await services.getStudentsByClassId(
      classId,
      page ? parseInt(page, 10) : 1,
      limit ? parseInt(limit, 10) : 10,
      search || ""
    );
    res.status(200).json(students);
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getAllStudents,
  getStudentById,
  createStudent,
  updateStudent,
  deleteStudent,
  getStudentsBySchoolId,
  getStudentsByClassId,
};
