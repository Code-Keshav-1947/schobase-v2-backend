# Schobase Backend Api Reference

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
