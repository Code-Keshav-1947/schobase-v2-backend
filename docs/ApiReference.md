# Schobase Backend Api Reference

## Health check

- `GET /health`: Returns HTTP 200 with `status: "ok"`, an ISO 8601 UTC `timestamp`, and `healthy: true`. No authentication is required. This checks HTTP availability, not the database connection.

## Authentication

- POST /api/auth/login -
  **To Login**
  Schema:

```json
{
  "identifier": "string",
  "password": "string"
}
```

**Identifier**: The email or username of the user

- POST /api/auth/refresh-token -
  Send the current refresh token as a `refreshToken` string in the JSON request body.
  On success, the response includes `accessToken` and a new `refreshToken` and updates both cookies.
- POST /api/auth/logout -
  **To Logout**
- GET /api/auth/me -
  **To get the current logged in user**

## School

- GET /api/schools -
  **To get the all school information**
  **Role**: Admin
- GET /api/schools/:id -
  **To get the school information by id**
  **Role**: Admin, School Admin, Teacher, Student

**Admin can get any school information, Others can only get their own school information**

- POST /api/schools -
  **To create a new school**
  **Role**: Admin
  **Schema**:

```json
{
  "name": "string",
  "address": "string",
  "phone": "string",
  "email": "string",
  "website": "string and optional",
  "establishmentYear": "number and optional"
}
```

- PUT /api/schools/:id -
  **To update the school information by id**
  **Role**: Admin, School Admin
  Schema:

```json
{
  "name": "string",
  "address": "string",
  "phone": "string",
  "email": "string",
  "website": "string and optional",
  "establishmentYear": "number and optional"
}
```

**Admin can update any school information, School Admin can only update their own school information**

- DELETE /api/schools/:id -
  **To delete the school information by id**
  **Role**: Admin

## Class

- GET /api/classes -
  **To get all classes**
  **Role:** Admin
- GET /api/classes/:id -
  **To get the class information by id**
  **Role:** Admin, School Admin
- POST /api/classes/ -
  **To create a new class**
  **Role:** Admin, School Admin
  **Schema :**

```json
{
  "name": "string",
  "schoolId": "string"
}
```

- PUT /api/classes/:id -
  **To update the class information by id**
  **Role:** Admin, School Admin
  **Schema :**

```json
{
  "name": "string",
  "schoolId": "string"
}
```

- DELETE /api/classes/:id -
  **To delete the class information by id**
  **Role:** Admin, School Admin
- GET /api/classes/school/:schoolId -
  **To get classes by school id**
  **Role:** Admin, School Admin
- GET /api/classes/teacher/:teacherId -
  **To get classes by teacher id**
  **Role:** Admin, School Admin

## Student

- GET /api/students -
  **To get all students**
  **Role:** Admin, School Admin
- GET /api/students/:id -
  **To get the student information by id**
  **Role:** Admin, School Admin, Teacher
- POST /api/students/ -
  **To create a new student**
  **Role:** Admin, School Admin
- PUT /api/students/:id -
  **To update the student information by id**
  **Role:** Admin, School Admin
- DELETE /api/students/:id -
  **To delete the student information by id**
  **Role:** Admin, School Admin
- GET /api/students/class/:classId -
  **To get students by class id**
  **Role:** Admin, School Admin, Teacher
- GET /api/students/school/:schoolId -
  **To get students by school id**
  **Role:** Admin, School Admin, Teacher

## Teacher

- GET /api/teachers -
  **To list teachers** (all schools for Admin; own school for School Admin)
  **Role:** Admin, School Admin
  **Optional query parameters:** `page` (default: `1`), `limit` (default: `10`), and `search` (case-insensitive substring match on username or email).
