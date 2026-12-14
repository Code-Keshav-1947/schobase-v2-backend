const z = require("zod");

const statusEnum = z.enum(["PRESENT", "ABSENT", "LATE", "EXCUSED"]);

const dateSchema = z.string().trim().refine((v) => {
  if (/^\d{4}-\d{2}-\d{2}$/.test(v)) return true;
  if (/^\d{2}[-/]\d{2}[-/]\d{4}$/.test(v)) return true;
  return false;
}, "Date must be YYYY-MM-DD").transform((v) => {
  if (/^\d{4}-\d{2}-\d{2}$/.test(v)) return v;
  const m = v.match(/^(\d{2})[-/](\d{2})[-/](\d{4})$/);
  if (m) return `${m[3]}-${m[2]}-${m[1]}`;
  return v;
});

const markAttendanceSchema = z.object({
  classId: z.string().min(1, "classId is required"),
  date: dateSchema,
  academicYearId: z.string().trim().min(1).optional().nullable(),
  termId: z.string().trim().min(1).optional().nullable(),
  records: z.array(z.object({
    studentId: z.string().min(1, "studentId is required"),
    status: statusEnum,
    note: z.string().trim().max(500).optional().nullable(),
  })).min(1, "At least one attendance record is required"),
});

module.exports = {
  markAttendanceSchema,
};
