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

- POST /api/auth/logout -
  **To Logout**
- GET /api/auth/me -
  **To get the current logged in user**

## School

- GET /api/school -
  **To get the all school information**
  **Role**: Admin
- GET /api/school/:id -
  **To get the school information by id**
  **Role**: Admin, School Admin

**Admin can get any school information, School Admin can only get their own school information**

- POST /api/school -
  **To create a new school**
  **Role**: Admin
  Schema:

```json
{
  "name": "string",
  "address": "string",
  "phone": "string",
  "email": "string"
}
```

- PUT /api/school/:id -
  **To update the school information by id**
  **Role**: Admin, School Admin

**Admin can update any school information, School Admin can only update their own school information**

- DELETE /api/school/:id -
  **To delete the school information by id**
  **Role**: Admin
