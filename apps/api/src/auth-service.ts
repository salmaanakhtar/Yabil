import { createHash, randomBytes, randomUUID, timingSafeEqual } from "node:crypto";

import {
  ConflictError,
  ForbiddenError,
  getStockPermissionsForRole,
  UnauthorizedError,
  type UserRole
} from "@yabil/domain";
import { type AuthSessionDto } from "@yabil/contracts";
import bcrypt from "bcryptjs";
import { SignJWT, jwtVerify } from "jose";

import type { PlatformRepositoryBundle } from "./platform-repositories.js";
import type { PlatformSessionRecord } from "./platform-types.js";

interface AuthServiceOptions {
  accessTokenTtlSeconds: number;
  jwtSecret: string;
  refreshTokenTtlDays: number;
  repositories: PlatformRepositoryBundle;
}

interface AccessTokenPayload {
  activeCompanyId: string | null;
  companyRole: UserRole | null;
  displayName: string;
  sessionId: string;
  username: string;
  userId: string;
}

export interface LoginResult {
  accessToken: string;
  refreshToken: string;
  session: AuthSessionDto;
}

export interface RefreshResult extends LoginResult {}

export interface SelectCompanyResult {
  accessToken: string;
  session: AuthSessionDto;
}

export interface AuthenticatedSession {
  payload: AccessTokenPayload;
  session: AuthSessionDto;
}

export class AuthService {
  private readonly accessTokenTtlSeconds: number;
  private readonly jwtSecret: Uint8Array;
  private readonly refreshTokenTtlDays: number;
  private readonly repositories: PlatformRepositoryBundle;

  constructor(options: AuthServiceOptions) {
    this.accessTokenTtlSeconds = options.accessTokenTtlSeconds;
    this.jwtSecret = new TextEncoder().encode(options.jwtSecret);
    this.refreshTokenTtlDays = options.refreshTokenTtlDays;
    this.repositories = options.repositories;
  }

  async authenticateAccessToken(token: string): Promise<AuthenticatedSession> {
    let payload;

    try {
      ({ payload } = await jwtVerify(token, this.jwtSecret, {
        algorithms: ["HS256"]
      }));
    } catch {
      throw new UnauthorizedError("Your access token is invalid or has expired.");
    }

    const accessPayload = parseAccessTokenPayload(payload);
    const sessionRecord = await this.repositories.sessions.getById(accessPayload.sessionId);
    validateActiveSession(sessionRecord);

    if (sessionRecord.userId !== accessPayload.userId) {
      throw new UnauthorizedError("The access token does not match the active session.");
    }

    const session = await this.buildSession(sessionRecord.userId, sessionRecord.activeCompanyId);
    const activeMembership = session.companies.find(
      (item) => item.companyId === session.activeCompanyId
    ) ?? null;

    return {
      payload: {
        activeCompanyId: session.activeCompanyId,
        companyRole: activeMembership?.role ?? null,
        displayName: session.user.displayName,
        sessionId: sessionRecord.id,
        userId: session.user.id,
        username: session.user.username
      },
      session
    };
  }

  async getSession(sessionId: string, userId: string): Promise<AuthSessionDto> {
    const session = await this.repositories.sessions.getById(sessionId);
    validateActiveSession(session);

    if (session.userId !== userId) {
      throw new UnauthorizedError("The current session does not belong to this user.");
    }

    return this.buildSession(userId, session.activeCompanyId);
  }

  async login(input: { password: string; username: string }): Promise<LoginResult> {
    const [companyCount, userCount] = await Promise.all([
      this.repositories.companies.count(),
      this.repositories.users.count()
    ]);

    if (companyCount === 0 && userCount === 0) {
      throw new ConflictError("Platform setup is required before sign-in.");
    }

    const user = await this.repositories.users.getByUsername(input.username);

    if (!user || user.status !== "active") {
      throw new UnauthorizedError("Invalid username or password.");
    }

    const passwordMatches = await bcrypt.compare(input.password, user.passwordHash);

    if (!passwordMatches) {
      throw new UnauthorizedError("Invalid username or password.");
    }

    const companies = await this.repositories.companies.listForUser(user.id);

    if (companies.length === 0) {
      throw new ForbiddenError("This user has not been assigned to any companies.");
    }

    const activeCompanyId = companies.length === 1 ? companies[0]!.companyId : null;
    const sessionId = randomUUID();
    const refreshTokenDescriptor = this.createRefreshToken(sessionId);
    const sessionRecord = await this.repositories.sessions.create({
      activeCompanyId,
      expiresAt: this.createRefreshExpiry(),
      id: sessionId,
      refreshTokenHash: refreshTokenDescriptor.hash,
      userId: user.id
    });

    const session = await this.buildSession(user.id, sessionRecord.activeCompanyId);

    return {
      accessToken: await this.createAccessToken(sessionRecord, session),
      refreshToken: refreshTokenDescriptor.token,
      session
    };
  }

  async logout(sessionId: string, userId: string): Promise<void> {
    const session = await this.repositories.sessions.getById(sessionId);
    validateActiveSession(session);

    if (session.userId !== userId) {
      throw new UnauthorizedError("The current session does not belong to this user.");
    }

    await this.repositories.sessions.revoke(sessionId, new Date().toISOString());
  }

  async refresh(refreshToken: string): Promise<RefreshResult> {
    const { secret, sessionId } = parseRefreshToken(refreshToken);
    const session = await this.repositories.sessions.getById(sessionId);
    validateActiveSession(session);

    if (!matchesHashedToken(secret, session.refreshTokenHash)) {
      throw new UnauthorizedError("The refresh token is invalid.");
    }

    const nextRefreshToken = this.createRefreshToken(sessionId);
    const nextExpiry = this.createRefreshExpiry();
    const updatedSession = await this.repositories.sessions.update(sessionId, {
      expiresAt: nextExpiry,
      refreshTokenHash: nextRefreshToken.hash
    });
    validateActiveSession(updatedSession);

    const sessionView = await this.buildSession(updatedSession.userId, updatedSession.activeCompanyId);

    return {
      accessToken: await this.createAccessToken(updatedSession, sessionView),
      refreshToken: nextRefreshToken.token,
      session: sessionView
    };
  }

  async selectCompany(input: {
    companyId: string;
    sessionId: string;
    userId: string;
  }): Promise<SelectCompanyResult> {
    const session = await this.repositories.sessions.getById(input.sessionId);
    validateActiveSession(session);

    if (session.userId !== input.userId) {
      throw new UnauthorizedError("The current session does not belong to this user.");
    }

    const membership = await this.repositories.userCompanies.getUserCompany(
      input.userId,
      input.companyId
    );

    if (!membership) {
      throw new ForbiddenError("This user does not have access to the selected company.");
    }

    const updatedSession = await this.repositories.sessions.update(input.sessionId, {
      activeCompanyId: input.companyId
    });
    validateActiveSession(updatedSession);

    const sessionView = await this.buildSession(updatedSession.userId, updatedSession.activeCompanyId);

    return {
      accessToken: await this.createAccessToken(updatedSession, sessionView),
      session: sessionView
    };
  }

  private async buildSession(
    userId: string,
    activeCompanyId: string | null
  ): Promise<AuthSessionDto> {
    const user = await this.repositories.users.getById(userId);

    if (!user || user.status !== "active") {
      throw new UnauthorizedError("The current user is not active.");
    }

    const companies = await this.repositories.companies.listForUser(userId);
    const activeMembership =
      companies.find((item) => item.companyId === activeCompanyId) ?? null;

    return {
      activeCompanyId,
      activeCompanyName: activeMembership?.companyName ?? null,
      activePermissions: activeMembership ? getStockPermissionsForRole(activeMembership.role) : [],
      activeRole: activeMembership?.role ?? null,
      companies: companies.map((company) => ({
        ...company,
        permissions: getStockPermissionsForRole(company.role)
      })),
      user: {
        displayName: user.displayName,
        id: user.id,
        status: user.status,
        username: user.username
      }
    };
  }

  private async createAccessToken(
    session: PlatformSessionRecord,
    sessionView: AuthSessionDto
  ): Promise<string> {
    return new SignJWT({
      activeCompanyId: sessionView.activeCompanyId,
      companyRole: sessionView.activeRole,
      displayName: sessionView.user.displayName,
      sessionId: session.id,
      username: sessionView.user.username,
      userId: sessionView.user.id
    })
      .setProtectedHeader({ alg: "HS256" })
      .setIssuedAt()
      .setExpirationTime(`${this.accessTokenTtlSeconds}s`)
      .sign(this.jwtSecret);
  }

  private createRefreshExpiry(): string {
    const expiresAt = new Date();
    expiresAt.setUTCDate(expiresAt.getUTCDate() + this.refreshTokenTtlDays);
    return expiresAt.toISOString();
  }

  private createRefreshToken(sessionId: string) {
    const sessionSecret = randomBytes(32).toString("base64url");

    return {
      hash: hashTokenSecret(sessionSecret),
      token: `${sessionId}.${sessionSecret}`
    };
  }
}

function hashTokenSecret(value: string): string {
  return createHash("sha256").update(value).digest("hex");
}

function matchesHashedToken(secret: string, expectedHash: string): boolean {
  const actualHash = Buffer.from(hashTokenSecret(secret), "utf8");
  const expectedHashBuffer = Buffer.from(expectedHash, "utf8");

  if (actualHash.length !== expectedHashBuffer.length) {
    return false;
  }

  return timingSafeEqual(actualHash, expectedHashBuffer);
}

function parseAccessTokenPayload(payload: Record<string, unknown>): AccessTokenPayload {
  const {
    activeCompanyId,
    companyRole,
    displayName,
    sessionId,
    userId,
    username
  } = payload;

  if (
    typeof displayName !== "string" ||
    typeof sessionId !== "string" ||
    typeof userId !== "string" ||
    typeof username !== "string"
  ) {
    throw new UnauthorizedError("The access token payload is invalid.");
  }

  if (
    activeCompanyId !== null &&
    activeCompanyId !== undefined &&
    typeof activeCompanyId !== "string"
  ) {
    throw new UnauthorizedError("The access token company context is invalid.");
  }

  if (
    companyRole !== null &&
    companyRole !== undefined &&
    companyRole !== "admin" &&
    companyRole !== "stock_manager" &&
    companyRole !== "standard_user"
  ) {
    throw new UnauthorizedError("The access token role is invalid.");
  }

  return {
    activeCompanyId: activeCompanyId ?? null,
    companyRole: companyRole ?? null,
    displayName,
    sessionId,
    userId,
    username
  };
}

function parseRefreshToken(value: string) {
  const separatorIndex = value.indexOf(".");

  if (separatorIndex === -1) {
    throw new UnauthorizedError("The refresh token format is invalid.");
  }

  const sessionId = value.slice(0, separatorIndex);
  const secret = value.slice(separatorIndex + 1);

  if (!sessionId || !secret) {
    throw new UnauthorizedError("The refresh token format is invalid.");
  }

  return { secret, sessionId };
}

function validateActiveSession(
  session: PlatformSessionRecord | null
): asserts session is PlatformSessionRecord {
  if (!session) {
    throw new UnauthorizedError("The current session does not exist.");
  }

  if (session.revokedAt) {
    throw new UnauthorizedError("The current session has been revoked.");
  }

  if (Date.parse(session.expiresAt) <= Date.now()) {
    throw new UnauthorizedError("The current session has expired.");
  }
}
