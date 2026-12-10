const db = require("../prisma/db");
const jwt = require("jsonwebtoken");
const { comparePasswords } = require("../../utils/password");
const { UnauthorizedError, BadRequestError } = require("../../utils/errors");
const { generateRefreshToken, hashRefreshToken } = require("../../utils/token");
const { loadConfig } = require("../../config/env");

const User = db.user;
const ACCESS_TOKEN_TTL = "15m";

const getAccessSecret = () => loadConfig().accessTokenSecret;

const getProfileForUser = async (user) => {
  let profileInstance;

  if (user.role === "ADMIN") {
    profileInstance = await db.admin.findUnique({
      where: { userId: user.id },
    });
    if (!profileInstance) {
      throw new UnauthorizedError("Admin profile not found");
    }
    return profileInstance;
  }

  if (user.role === "SCHOOL_ADMIN") {
    profileInstance = await db.schoolAdmin.findUnique({
      where: { userId: user.id },
    });
    if (!profileInstance) {
      throw new UnauthorizedError("School admin profile not found");
    }
    return profileInstance;
  }

  if (user.role === "TEACHER") {
    profileInstance = await db.teacher.findUnique({
      where: { userId: user.id },
    });
    if (!profileInstance) {
      throw new UnauthorizedError("Teacher profile not found");
    }
    return profileInstance;
  }

  if (user.role === "STUDENT") {
    profileInstance = await db.student.findUnique({
      where: { userId: user.id },
    });
    if (!profileInstance) {
      throw new UnauthorizedError("Student profile not found");
    }
    return profileInstance;
  }

  throw new UnauthorizedError("Unsupported user role");
};

const buildAccessTokenPayload = (user, profileInstance) => ({
  userId: user.id,
  role: user.role,
  schoolId: profileInstance.schoolId || null,
  profileInstanceId: profileInstance.id,
});

const createRefreshTokenRecord = async (userId, tx = db) => {
  const refreshToken = generateRefreshToken();
  const tokenHash = hashRefreshToken(refreshToken);

  await tx.refreshToken.create({
    data: {
      tokenHash,
      userId,
      expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
    },
  });

  return refreshToken;
};

const login = async (identifier, password) => {
  const user = await User.findFirst({
    where: {
      OR: [{ username: identifier }, { email: identifier }],
    },
  });

  if (!user) {
    throw new UnauthorizedError("Invalid credentials");
  }

  const isPasswordValid = await comparePasswords(password, user.password);
  if (!isPasswordValid) {
    throw new UnauthorizedError("Invalid credentials");
  }

  const profileInstance = await getProfileForUser(user);

  const accessToken = jwt.sign(
    buildAccessTokenPayload(user, profileInstance),
    getAccessSecret(),
    {
      expiresIn: ACCESS_TOKEN_TTL,
      algorithm: "HS256",
    }
  );

  const refreshToken = await createRefreshTokenRecord(user.id);

  return { accessToken, refreshToken };
};

const refreshToken = async (token) => {
  if (!token || typeof token !== "string") {
    throw new BadRequestError("Refresh token is required");
  }

  const hashedUserToken = hashRefreshToken(token);
  const storedToken = await db.refreshToken.findUnique({
    where: {
      tokenHash: hashedUserToken,
    },
  });

  if (!storedToken) {
    throw new UnauthorizedError("Invalid refresh token");
  }

  if (storedToken.revokeAt) {
    throw new UnauthorizedError("Refresh token revoked");
  }

  if (storedToken.expiresAt < new Date()) {
    throw new UnauthorizedError("Refresh token expired");
  }

  const user = await User.findUnique({
    where: { id: storedToken.userId },
  });

  if (!user) {
    throw new UnauthorizedError("User not found");
  }

  const profileInstance = await getProfileForUser(user);

  const newRefreshToken = await db.$transaction(async (tx) => {
    const revoked = await tx.refreshToken.updateMany({
      where: {
        id: storedToken.id,
        revokeAt: null,
        expiresAt: {
          gt: new Date(),
        },
      },
      data: { revokeAt: new Date() },
    });

    if (revoked.count !== 1) {
      throw new UnauthorizedError(
        "Refresh token is no longer valid or has been revoked"
      );
    }

    return createRefreshTokenRecord(user.id, tx);
  });

  const accessToken = jwt.sign(
    buildAccessTokenPayload(user, profileInstance),
    getAccessSecret(),
    {
      expiresIn: ACCESS_TOKEN_TTL,
      algorithm: "HS256",
    }
  );

  return { accessToken, refreshToken: newRefreshToken };
};

const revokeRefreshToken = async (token) => {
  if (!token || typeof token !== "string") return;

  const tokenHash = hashRefreshToken(token);
  await db.refreshToken.updateMany({
    where: {
      tokenHash,
      revokeAt: null,
    },
    data: {
      revokeAt: new Date(),
    },
  });
};

const getMe = async (userId) => {
  const user = await User.findUnique({
    where: { id: userId },
    select: {
      id: true,
      username: true,
      email: true,
      role: true,
      createdAt: true,
      updatedAt: true,
      admin: { select: { id: true } },
      schoolAdmin: { select: { id: true, schoolId: true, school: { select: { id: true, name: true } } } },
      teacher: { select: { id: true, schoolId: true, school: { select: { id: true, name: true } } } },
      student: { select: { id: true, schoolId: true, classId: true, school: { select: { id: true, name: true } } } },
    },
  });

  if (!user) {
    throw new UnauthorizedError("User not found");
  }

  const profile = user.admin || user.schoolAdmin || user.teacher || user.student || null;

  return {
    id: user.id,
    username: user.username,
    email: user.email,
    role: user.role,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
    profileId: profile?.id || null,
    schoolId: profile?.schoolId || null,
    schoolName: profile?.school?.name || null,
    classId: user.student?.classId || null,
  };
};

module.exports = {
  login,
  refreshToken,
  revokeRefreshToken,
  getMe,
};
