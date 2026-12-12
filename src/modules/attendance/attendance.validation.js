const z = require("zod");

const statusEnum = z.enum(["PRESENT", "ABSENT", "LATE", "EXCUSED"]);

const dateSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Date must be YYYY-MM-DD");

const markAttendanceSchema = z.object({
  classId: z.string().min(1, "classId is required"),
  date: dateSchema,
  records: z.array(z.object({
    studentId: z.string().min(1, "studentId is required"),
    status: statusEnum,
    note: z.string().trim().max(500).optional().nullable(),
  })).min(1, "At least one attendance record is required"),
});

module.exports = {
  markAttendanceSchema,
};
