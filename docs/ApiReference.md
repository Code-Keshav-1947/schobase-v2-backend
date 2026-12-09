# Schobase Backend Api Reference

## Health check

- `GET /health` - Returns HTTP 200 with `status: "ok"`, an ISO 8601 UTC `timestamp`, and `healthy: true`. No authentication is required. This checks HTTP availability, not the database connection.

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
  "refreshToken": "string"
}
```

  **Notes:** Send the current refresh token in the JSON body. On success, the response includes a new `accessToken` and `refreshToken`, and both cookies are updated.

- `POST /api/auth/logout` - Log out the current session.
  **Role:** Public
  **Notes:** Clears auth cookies.

- `GET /api/auth/me` - Get the current user's `id`, `username`, `email`, `role`, `createdAt`, and `updatedAt`.
  **Role:** Authenticated user

## School

- `GET /api/schools` - Get all schools.
  **Role:** Admin
  **Query params:** `page` (optional), `limit` (optional), `search` (optional; matches name/address)

- `GET /api/schools/:id` - Get school information by ID.
  **Role:** Admin, School Admin, Teacher, Student
  **Notes:** Admin can access any school; other roles can access only their own school.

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
  **Query params:** `page` (optional), `take` (optional), `search` (optional)

- `GET /api/classes/:id` - Get class information by ID.
  **Role:** Admin, School Admin
  **Notes:** School Admin access is limited to their own school.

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
  **Schema:**

```json
{
  "name": "string",
  "schoolId": "string"
}
```

- `DELETE /api/classes/:id` - Delete a class by ID.
  **Role:** Admin, School Admin

- `GET /api/classes/school/:schoolId` - Get classes by school ID.
  **Role:** Admin, School Admin
  **Notes:** School Admin can access only their own school.

- `GET /api/classes/teacher/:teacherId` - Get classes by teacher ID.
  **Role:** Admin, School Admin
  **Notes:** School Admin can access only teachers from their own school.

## Student

- `GET /api/students` - Get all students.
  **Role:** Admin
  **Query params:** `page` (optional), `limit` (optional), `search` (optional)

- `GET /api/students/:id` - Get student information by ID.
  **Role:** Admin, School Admin, Teacher, Student
  **Notes:** Admin can access any student. School Admin/Teacher access is limited to students in their own school. Student access is limited to their own record.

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
  "schoolId": "string",
  "classId": "string"
}
```

- `PUT /api/students/:id` - Update student information by ID.
  **Role:** Admin, School Admin, Teacher
  **Notes:** School Admin/Teacher can update only students in their own school. Provide only fields to change; when updating password, include matching `confirmPassword`.
  **Schema:**

```json
{
  "username": "string (optional)",
  "email": "string (optional)",
  "password": "string (optional)",
  "confirmPassword": "string (optional)",
  "name": "string (optional)",
  "schoolId": "string (optional)",
  "classId": "string (optional)"
}
```

- `DELETE /api/students/:id` - Delete a student by ID.
  **Role:** Admin, School Admin, Teacher
<<<<<<< HEAD
  **Notes:** School Admin/Teacher can delete only students in their own school.

- `GET /api/students/class/:classId` - Get students by class ID.
  **Role:** Admin, School Admin, Teacher
  **Notes:** School Admin access is limited to classes in their own school.

- `GET /api/students/school/:schoolId` - Get students by school ID.
  **Role:** Admin, School Admin, Teacher
  **Notes:** School Admin access is limited to their own school.

## Teacher

- `GET /api/teachers` - Get teachers.
  **Role:** Admin, School Admin
  **Query params:** `page` (optional), `limit` (optional), `search` (optional; matches username/email)
  **Notes:** Admin receives all teachers; School Admin receives teachers from their own school.

- `GET /api/teachers/school/:schoolId` - Get teachers by school ID.
  **Role:** Admin, School Admin
  **Notes:** School Admin can access only their own school.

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
=======

## Teacher

- GET /api/teachers -
  **To list teachers** (all schools for Admin; own school for School Admin)
  **Role:** Admin, School Admin
  **Optional query parameters:** `page` (default: `1`), `limit` (default: `10`), and `search` (case-insensitive substring match on username or email).
>>>>>>> 80a4dbcaf3e29f6cadc07e0f8e7446c61060ed80
