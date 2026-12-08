const services = require("./student.service");
const classService = require("../class/class.service");
const compareRoles = require("../../utils/compareRoles");

const getAllStudents = async (req, res) => {
  const { page, limit, search } = req.query;
  try {
    const students = await services.getAllStudents(
      page ? parseInt(page) : 1,
      limit ? parseInt(limit) : 10,
      search || ""
    );
    res.status(200).json(students);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

const getStudentById = async (req, res) => {
  const { id } = req.params;
  const { role, userId } = req.user;
  try {
    if (compareRoles(["student"], role) && userId !== id) {
      return res.status(403).json({
        error: "You are not authorized to view this student's details",
      });
    }
    const student = await services.getStudentById(id);
    if (!student) {
      return res.status(404).json({ error: "Student not found" });
    }
    if (
      compareRoles(["teacher"], role) &&
      student.schoolId !== req.user.schoolId
    ) {
      return res.status(403).json({
        error: "You are not authorized to view this student's details",
      });
    }
    res.status(200).json(student);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

const createStudent = async (req, res) => {
  const studentData = req.body;
  try {
    const { role, schoolId } = req.user;
    if (
      compareRoles(["student"], role) ||
      (compareRoles(["teacher"], role) && schoolId !== studentData.schoolId) ||
      (compareRoles(["school_admin"], role) && schoolId !== studentData.schoolId)
    ) {
      return res.status(403).json({
        error: "You are not authorized to create a student",
      });
    }
    const student = await services.createStudent(studentData);
    res.status(201).json(student);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

const updateStudent = async (req, res) => {
  const { id } = req.params;
  const studentData = req.body;
  const { role, userId, schoolId } = req.user;
  try {
    if (compareRoles(["student"], role) && userId !== id) {
      return res.status(403).json({
        error: "You are not authorized to update this student's details",
      });
    }
    const student = await services.getStudentById(id);
    if (!student) {
      return res.status(404).json({ error: "Student not found" });
    }
    if (compareRoles(["teacher"], role) && student.schoolId !== schoolId) {
      return res.status(403).json({
        error: "You are not authorized to update this student's details",
      });
    }
    if (compareRoles(["school_admin"], role) && student.schoolId !== schoolId) {
      return res.status(403).json({
        error: "You are not authorized to update this student's details",
      });
    }
    const updatedStudent = await services.updateStudent(id, studentData);
    res.status(200).json(updatedStudent);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

const deleteStudent = async (req, res) => {
  const { id } = req.params;
  const { role, schoolId } = req.user;
  try {
    const student = await services.getStudentById(id);
    if (!student) {
      return res.status(404).json({ error: "Student not found" });
    }
    if (compareRoles(["teacher"], role) && student.schoolId !== schoolId) {
      return res.status(403).json({
        error: "You are not authorized to delete this student",
      });
    }
    if (compareRoles(["school_admin"], role) && student.schoolId !== schoolId) {
      return res.status(403).json({
        error: "You are not authorized to delete this student",
      });
    }
    await services.deleteStudent(id);
    res.status(200).json({ message: "Student deleted successfully" });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

const getStudentsBySchoolId = async (req, res) => {
  const { schoolId } = req.params;
  const { role, userId, schoolId: userSchoolId } = req.user;
  try {
    if (
      compareRoles(["school_admin"], role) &&
      userSchoolId !== schoolId
    ) {
      return res.status(403).json({
        error: "You are not authorized to view students from this school",
      });
    }
    const students = await services.getStudentsBySchoolId(schoolId);
    res.status(200).json(students);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

const getStudentsByClassId = async (req, res) => {
  const { classId } = req.params;
  const { role, userId, schoolId: userSchoolId } = req.user;
  try {
    const Class = await classService.getClassById(classId);
    if (!Class) {
      return res.status(404).json({ error: "Class not found" });
    }
    if (
      compareRoles(["school_admin"], role) &&
      userSchoolId !== Class.schoolId
    ) {
      return res.status(403).json({
        error: "You are not authorized to view students from this class",
      });
    }
    const students = await services.getStudentsByClassId(classId);
    res.status(200).json(students);
  } catch (error) {
    res.status(500).json({ error: error.message });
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
