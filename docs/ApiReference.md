# Schobase Backend Api Reference

## Operations

- `GET /health` - Liveness probe. Returns HTTP 200 with `status: "ok"`, an ISO 8601 UTC `timestamp`, and `healthy: true`. No authentication is required. This checks HTTP availability, not the database connection.

- `GET /ready` - Readiness probe. Checks PostgreSQL connectivity and returns HTTP 200 with `ready: true` and `checks.database: "up"`, or HTTP 503 with `ready: false` and `checks.database: "down"`.

Every response includes an `X-Request-ID` header. Clients may send their own `X-Request-ID` (1-64 characters: letters, digits, `.`, `_`, or `-`); otherwise the API generates one and includes it in error responses as `requestId`.

Paginated list endpoints accept `page` (minimum 1, default 1) and `limit` (minimum 1, maximum 100, default 10). Out-of-range or invalid values are normalized.

Authentication endpoints may return HTTP 429 with `Retry-After` and `X-RateLimit-*` headers when the brute-force limit is exceeded.

## Authentication

- `POST /api/auth/login` - Log in with a username/email and password.
  **Role:** Public
  **Schema:**

```json
{
  "identifier": "string",
  "password": "string"
}
```

  **Notes:** `identifier` is the user's email or username. On success, the API returns `accessToken` and `refreshToken` and also sets `accessToken`/`refreshToken` HttpOnly cookies.

- `POST /api/auth/refresh-token` - Rotate tokens using a refresh token.
  **Role:** Public (valid refresh token required)
  **Schema:**

```json
{
  "refreshToken": "string (optional if refreshToken cookie is present)"
}
```

  **Notes:** The refresh token can be sent in the JSON body or via the `refreshToken` cookie. On success, the response includes a new `accessToken` and `refreshToken`, both cookies are updated, and the previous refresh token is revoked.

- `POST /api/auth/logout` - Log out the current session.
  **Role:** Public
  **Notes:** Revokes the provided refresh token (body or cookie, if present) and clears auth cookies.

- `GET /api/auth/me` - Get the current user's `id`, `username`, `email`, `role`, `createdAt`, and `updatedAt`.
  **Role:** Authenticated user

## School

- `GET /api/schools` - Get all schools.
  **Role:** Admin
  **Query params:** `page` (optional), `limit` (optional), `search` (optional; case-insensitive substring match on school name or address)

- `GET /api/schools/:id` - Get school information by ID.
  **Role:** Admin, School Admin, Teacher, Student
  **Notes:** Admin can access any school; other roles can access only their own school. An authorized request for a school that does not exist returns HTTP 404 (`School not found`).

- `POST /api/schools` - Create a new school.
  **Role:** Admin
  **Schema:**

```json
{
  "name": "string",
  "address": "string",
  "phone": "string",
  "email": "string",
  "website": "string (optional)",
  "establishmentYear": "number (optional)"
}
```

- `PUT /api/schools/:id` - Update school information by ID.
  **Role:** Admin, School Admin
  **Notes:** Admin can update any school; School Admin can update only their own school. Provide at least one field.
  **Schema:**

```json
{
  "name": "string (optional)",
  "address": "string (optional)",
  "phone": "string (optional)",
  "email": "string (optional)",
  "website": "string (optional)",
  "establishmentYear": "number (optional)"
}
```

- `DELETE /api/schools/:id` - Delete a school by ID.
  **Role:** Admin

## Class

- `GET /api/classes` - Get all classes.
  **Role:** Admin
  **Query params:** `page` (optional), `limit` (optional), `search` (optional; matches class name)
  **Response:** Paginated `{ classes, meta }`; classes are ordered by newest creation time first.

- `GET /api/classes/:id` - Get class information by ID.
  **Role:** Admin, School Admin
  **Notes:** School Admin access is limited to classes in their own school. An authorized request for a class that does not exist returns HTTP 404 (`Class not found`).

- `POST /api/classes` - Create a new class.
  **Role:** Admin, School Admin
  **Notes:** School Admin can create classes only for their own school.
  **Schema:**

```json
{
  "name": "string",
  "schoolId": "string"
}
```

- `PUT /api/classes/:id` - Update class information by ID.
  **Role:** Admin, School Admin
  **Notes:** School Admin can update only classes in their own school. Provide at least one field.
  **Schema:**

```json
{
  "name": "string (optional)",
  "schoolId": "string (optional)"
}
```

- `DELETE /api/classes/:id` - Delete a class by ID.
  **Role:** Admin, School Admin
  **Notes:** School Admin can delete only classes in their own school.

- `GET /api/classes/school/:schoolId` - Get classes by school ID.
  **Role:** Admin, School Admin
  **Query params:** `page` (optional), `limit` (optional), `search` (optional; case-insensitive substring match on class name)
  **Notes:** School Admin can access only their own school. Returns paginated `{ classes, meta }`.

- `GET /api/classes/teacher/:teacherId` - Get classes by teacher ID.
  **Role:** Admin, School Admin
  **Query params:** `page` (optional), `limit` (optional), `search` (optional; matches class name)
  **Notes:** School Admin can access only teachers from their own school. Returns paginated `{ classes, meta }`.

## Student

- `GET /api/students` - Get all students.
  **Role:** Admin
  **Query params:** `page` (optional), `limit` (optional), `search` (optional; matches name/username/email)

- `GET /api/students/:id` - Get student information by ID.
  **Role:** Admin, School Admin, Teacher, Student
  **Notes:** Admin can access any student. School Admin/Teacher access is limited to students in their own school. Student access is limited to their own profile.

- `POST /api/students` - Create a new student (creates a linked user account and student profile).
  **Role:** Admin, School Admin, Teacher
  **Notes:** School Admin/Teacher can create students only for their own school.
  **Schema:**

```json
{
  "username": "string",
  "email": "string",
  "password": "string",
  "confirmPassword": "string",
  "name": "string",
  "extraInfo": "string (optional)",
  "schoolId": "string",
  "classId": "string"
}
```

- `PUT /api/students/:id` - Update student information by ID.
  **Role:** Admin, School Admin, Teacher
  **Notes:** School Admin/Teacher can update only students in their own school. Provide at least one field; when updating password, include matching `confirmPassword`.
  **Schema:**

```json
{
  "username": "string (optional)",
  "email": "string (optional)",
  "password": "string (optional)",
  "confirmPassword": "string (optional)",
  "name": "string (optional)",
  "extraInfo": "string (optional)",
  "schoolId": "string (optional)",
  "classId": "string (optional)"
}
```

- `DELETE /api/students/:id` - Delete a student by ID.
  **Role:** Admin, School Admin, Teacher
  **Notes:** School Admin/Teacher can delete only students in their own school. Deleting a student also removes the linked user account.

- `GET /api/students/class/:classId` - Get students by class ID.
  **Role:** Admin, School Admin, Teacher
  **Query params:** `page` (optional), `limit` (optional), `search` (optional; case-insensitive substring match on student name, username, or email)
  **Notes:** School Admin/Teacher access is limited to classes in their own school.

- `GET /api/students/school/:schoolId` - Get students by school ID.
  **Role:** Admin, School Admin, Teacher
  **Query params:** `page` (optional), `limit` (optional), `search` (optional; matches part of the student's name, username, or email without regard to case)
  **Notes:** School Admin/Teacher access is limited to their own school.
  **Response:** `{ students, meta: { total, page, limit, totalPages } }`; `students` can be empty even when `meta.total` is nonzero if the requested page is past the last page.

## Teacher

- `GET /api/teachers` - Get teachers.
  **Role:** Admin, School Admin
  **Query params:** `page` (optional), `limit` (optional), `search` (optional; matches username/email)
  **Notes:** Admin receives all teachers; School Admin receives teachers from their own school.
  **Response:** `{ teachers, meta: { total, page, limit, totalPages } }`.

- `GET /api/teachers/school/:schoolId` - Get teachers by school ID.
  **Role:** Admin, School Admin
  **Query params:** `page` (optional), `limit` (optional), `search` (optional; matches username/email)
  **Notes:** School Admin can access only their own school.
  **Response:** `{ teachers, meta: { total, page, limit, totalPages } }`.

- `GET /api/teachers/:id` - Get teacher information by ID.
  **Role:** Admin, School Admin
  **Notes:** School Admin can access only teachers from their own school.

- `POST /api/teachers` - Create a new teacher (creates a linked user account and teacher profile).
  **Role:** Admin, School Admin
  **Notes:** School Admin can create teachers only for their own school.
  **Schema:**

```json
{
  "username": "string",
  "email": "string",
  "password": "string",
  "schoolId": "string"
}
```

- `PUT /api/teachers/:id` - Update teacher information by ID.
  **Role:** Admin, School Admin
  **Notes:** School Admin can update only teachers in their own school and cannot reassign to another school. Provide at least one field.
  **Schema:**

```json
{
  "username": "string (optional)",
  "email": "string (optional)",
  "password": "string (optional)",
  "schoolId": "string (optional)"
}
```

- `DELETE /api/teachers/:id` - Delete a teacher by ID.
  **Role:** Admin, School Admin
  **Notes:** School Admin can delete only teachers in their own school. Deleting a teacher also removes the linked user account.

## School Admin

- `GET /api/school-admins` - Get school admins.
  **Role:** Admin, School Admin
  **Query params:** `page` (optional), `limit` (optional), `search` (optional; matches username/email)
  **Notes:** Admin receives all school admins; School Admin receives school admins from their own school.

- `GET /api/school-admins/school/:schoolId` - Get school admins by school ID.
  **Role:** Admin, School Admin
  **Query params:** `page` (default `1`), `limit` (default `10`), `search` (optional; case-insensitive substring match on username or email)
  **Notes:** School Admin can access only their own school.

- `GET /api/school-admins/:id` - Get school admin information by ID.
  **Role:** Admin, School Admin
  **Notes:** School Admin can access only school admins from their own school.

- `POST /api/school-admins` - Create a new school admin (creates a linked user account and school admin profile).
  **Role:** Admin
  **Schema:**

```json
{
  "username": "string",
  "email": "string",
  "password": "string",
  "schoolId": "string"
}
```

- `PUT /api/school-admins/:id` - Update school admin information by ID.
  **Role:** Admin, School Admin
  **Notes:** School Admin can update only school admins in their own school and cannot reassign to another school. Provide at least one field.
  **Schema:**

```json
{
  "username": "string (optional)",
  "email": "string (optional)",
  "password": "string (optional)",
  "schoolId": "string (optional)"
}
```

- `DELETE /api/school-admins/:id` - Delete a school admin by ID.
  **Role:** Admin
  **Notes:** Deleting a school admin also removes the linked user account.

## Admin

- `GET /api/admins` - Get all platform admins.
  **Role:** Admin
  **Query params:** `page` (default `1`), `limit` (default `10`), `search` (optional; matches username/email)

- `GET /api/admins/:id` - Get admin information by ID.
  **Role:** Admin

- `POST /api/admins` - Create a new admin (creates a linked user account and admin profile).
  **Role:** Admin
  **Schema:**

```json
{
  "username": "string",
  "email": "string",
  "password": "string"
}
```

- `PUT /api/admins/:id` - Update admin information by ID.
  **Role:** Admin
  **Notes:** Provide at least one field.
  **Schema:**

```json
{
  "username": "string (optional)",
  "email": "string (optional)",
  "password": "string (optional)"
}
```

- `DELETE /api/admins/:id` - Delete an admin by ID.
  **Role:** Admin
  **Notes:** Deleting an admin also removes the linked user account.

## Notifications

- `GET /api/notifications` - Get notifications for the authenticated user.
  **Role:** Authenticated user
  **Query params:** `page` (optional), `limit` (optional), `unreadOnly` (optional, `true|false`)
  **Response:** `{ notifications, meta }`, where `meta.unreadCount` counts all unread notifications for the authenticated user, not just those on the requested page.

- `GET /api/notifications/unread-count` - Get unread notification count for the authenticated user.
  **Role:** Authenticated user
  **Response:** `{ unreadCount: number }` (returns `0` when there are no unread notifications).

- `PATCH /api/notifications/:id/read` - Mark one notification as read (own notification only).
  **Role:** Authenticated user
  **Response:** Returns the updated notification. Each successful call refreshes `readAt`, even if the notification was already read.

- `PATCH /api/notifications/read-all` - Mark all notifications as read for the authenticated user.
  **Role:** Authenticated user
  **Response:** `{ updated: number }` (the number of unread notifications marked as read; `0` if none were unread).

- `DELETE /api/notifications/:id` - Delete one notification (own notification only).
  **Role:** Authenticated user

- `POST /api/notifications` - Create/send a notification.
  **Role:** Admin, School Admin
  **Notes:** 
    - Provide `userId` to notify a single user, or `schoolId` to notify users in a school.
    - Admin can broadcast to all users only by setting `broadcastAll: true` (explicit, to avoid accidental global sends).
    - If neither `userId` nor `schoolId` is provided, School Admin defaults to their own school.
    - School Admin can only target their own school/users and cannot use `broadcastAll`.
  **Schema:**

```json
{
  "title": "string",
  "message": "string",
  "type": "string (optional)",
  "userId": "string (optional)",
  "schoolId": "string (optional)",
  "broadcastAll": "boolean (optional)"
}
```

## Attendance

- GET /api/attendance - List attendance records (paginated).
  **Role:** Admin, School Admin, Teacher, Student
  **Query params:** page, limit, date (`YYYY-MM-DD`), classId, studentId, status (`PRESENT` | `ABSENT` | `LATE` | `EXCUSED`), schoolId (admin only)
  **Notes:** Students only see their own records. School Admin/Teacher are scoped to their own school.

- GET /api/attendance/class/:classId - Get a class's attendance for one date.
  **Role:** Admin, School Admin, Teacher
  **Query params:** date (`YYYY-MM-DD`, required)

- POST /api/attendance/mark - Mark or update attendance for a class on a date.
  **Role:** Admin, School Admin, Teacher
  **Schema:**

```json
{
  "classId": "string",
  "date": "YYYY-MM-DD",
  "records": [
    { "studentId": "string", "status": "PRESENT | ABSENT | LATE | EXCUSED", "note": "string (optional)" }
  ]
}
```

  **Notes:** Upserts by `studentId + classId + date`; all students must belong to the class. School Admin/Teacher are scoped to their own school.

- GET /api/attendance/analytics - Attendance analytics for a date range.
  **Role:** Admin, School Admin, Teacher, Student
  **Query params:** classId, studentId, from (`YYYY-MM-DD`), to (`YYYY-MM-DD`), schoolId (admin only)
  **Notes:** Defaults to the current month when no range is provided. Students are forced to their own records. `attendanceRate` is `(present + late) / total × 100`, rounded to one decimal.
  **Response:** `{ filters, summary: { total, present, absent, late, excused, attendanceRate }, byMonth: [...], students: [{ student, class, months, total, present, absent, late, excused, attendanceRate }], totalStudents }`

## Homework

- GET /api/homework - Get homework (paginated).
  **Role:** Admin, School Admin, Teacher, Student
  **Query params:** page (optional), limit (optional), search (optional; title/description), classId (optional), schoolId (optional, admin only)
  **Notes:** Students only see homework for their own class. School Admin/Teacher are scoped to their own school.

- GET /api/homework/:id - Get homework by ID.
  **Role:** Admin, School Admin, Teacher, Student
  **Notes:** Students can only access homework for their own class. School Admin/Teacher are scoped to their own school.

- POST /api/homework - Create homework for a class.
  **Role:** Admin, School Admin, Teacher
  **Notes:** School Admin/Teacher can only create homework for classes in their own school.
  **Schema:**

`json
{
  \"title\": \"string\",
  \"description\": \"string (optional)\",
  \"classId\": \"string\",
  \"dueDate\": \"YYYY-MM-DD (optional)\",
  \"resourceUrl\": \"string (optional)\"
}
`

- PUT /api/homework/:id - Update homework.
  **Role:** Admin, School Admin, Teacher
  **Notes:** Provide at least one field. School Admin/Teacher can only update homework in their own school.
  **Schema:**

`json
{
  \"title\": \"string (optional)\",
  \"description\": \"string (optional)\",
  \"classId\": \"string (optional)\",
  \"dueDate\": \"YYYY-MM-DD or null (optional)\",
  \"resourceUrl\": \"string or null (optional)\"
}
`

- DELETE /api/homework/:id - Delete homework.
  **Role:** Admin, School Admin, Teacher
  **Notes:** School Admin/Teacher can only delete homework in their own school. Deletes the Cloudinary attachment if `resourceUrl` points to one.

## Uploads

- POST /api/uploads/homework-attachment - Upload a homework attachment to Cloudinary.
  **Role:** Admin, School Admin, Teacher
  **Schema:**

`json
{
  \"fileName\": \"string (optional)\",
  \"fileData\": \"data:<mime>;base64,...\"
}
`

  **Response:** `{ url, publicId, resourceType, format, bytes, originalFilename }`

- DELETE /api/uploads/homework-attachment - Delete an uploaded homework attachment.
  **Role:** Admin, School Admin, Teacher
  **Schema:**

`json
{
  \"publicId\": \"string\",
  \"resourceType\": \"image | video | raw (optional)\"
}
`

  **Notes:** Use the `publicId`/`resourceType` returned by the upload endpoint. Returns `{ \"result\": \"ok\" | \"not found\" }`.

## Fees

- GET /api/fees - Get fee records (paginated) with paid amount, pending balance, and a summary.
  **Role:** Admin, School Admin, Teacher, Student
  **Query params:** page, limit, search (title/student), classId, studentId, status (`UNPAID` | `PARTIAL` | `PAID`), category (`TUITION` | `TRANSPORT` | `OTHER`), billingMonth (`YYYY-MM`), schoolId (admin only)
  **Notes:** Students only see their own fees. School Admin/Teacher are scoped to their own school.
  **Response:** `{ fees, summary: { totalAmount, paidAmount, pending, balance, byCategory: { TUITION, TRANSPORT, OTHER } }, meta }` where each category total is `{ totalAmount, paidAmount, balance }`.

- GET /api/fees/:id - Get a fee with its payment history.
  **Role:** Admin, School Admin, Teacher, Student
  **Notes:** Students can only view their own fees.

- GET /api/fees/report/pending - Pending-fees report grouped by student.
  **Role:** Admin, School Admin, Teacher
  **Query params:** classId, studentId, category (`TUITION` | `TRANSPORT` | `OTHER`), billingMonth (`YYYY-MM`), search, schoolId (admin only)
  **Notes:** Only includes fees with an outstanding balance. School Admin/Teacher are scoped to their own school.
  **Response:** `{ rows: [{ student, class, feeCount, totalAmount, paidAmount, pending, byCategory, months, fees }], summary: { students, pendingFees, totalAmount, paidAmount, pending }, filters }`

- POST /api/fees - Create a fee for a single student, or for every student in a class (one record per student).
  **Role:** Admin, School Admin
  **Schema:**

`json
{
  \"title\": \"string\",
  \"description\": \"string (optional)\",
  \"category\": \"TUITION | TRANSPORT | OTHER (optional, defaults to TUITION)\",
  \"billingMonth\": \"YYYY-MM (optional, defaults to the current month)\",
  \"amount\": 100.00,
  \"dueDate\": \"YYYY-MM-DD (optional)\",
  \"studentId\": \"string (required unless classId is provided)\",
  \"classId\": \"string (optional; creates one fee per student in the class)\"
}
`

  **Notes:** Fees are stored per student and billed by month (`billingMonth`) and category. School Admin can only create fees for their own school. Students are notified when a fee is assigned. Returns `{ created, totalAmount }`.

- PUT /api/fees/:id - Update a fee.
  **Role:** Admin, School Admin
  **Schema:** any of `title`, `description`, `category`, `billingMonth`, `amount`, `dueDate`.

- DELETE /api/fees/:id - Delete a fee and its payment history.
  **Role:** Admin, School Admin

- POST /api/fees/:id/payments - Record a payment against a fee.
  **Role:** Admin, School Admin
  **Schema:**

`json
{
  \"amount\": 50.00,
  \"method\": \"CASH | BANK_TRANSFER | CARD | ONLINE | OTHER (optional)\",
  \"reference\": \"string (optional)\",
  \"note\": \"string (optional)\",
  \"paidAt\": \"YYYY-MM-DD (optional)\"
}
`

  **Notes:** Payments cannot exceed the remaining balance. Fee status is recalculated automatically (`UNPAID` → `PARTIAL` → `PAID`).

- DELETE /api/fees/:id/payments/:paymentId - Remove a payment and recalculate the fee status.
  **Role:** Admin, School Admin
