import { randomUUID } from "node:crypto";

import {
  ConflictError,
  ValidationError
} from "@yabil/domain";
import bcrypt from "bcryptjs";

import type { PlatformRepositoryBundle } from "./platform-repositories.js";

export interface PlatformSetupStatus {
  companyCount: number;
  reason: string | null;
  setupState: "bootstrap_required" | "inconsistent" | "ready";
  userCount: number;
}

export interface BootstrapPlatformResult {
  company: {
    databaseName: string;
    id: string;
    name: string;
  };
}

interface BootstrapPlatformInput {
  adminDisplayName: string;
  adminPassword: string;
  adminUsername: string;
  companyName: string;
}

export class PlatformSetupService {
  constructor(private readonly repositories: PlatformRepositoryBundle) {}

  async getStatus(): Promise<PlatformSetupStatus> {
    const [companyCount, userCount] = await Promise.all([
      this.repositories.companies.count(),
      this.repositories.users.count()
    ]);

    if (companyCount === 0 && userCount === 0) {
      return {
        companyCount,
        reason: null,
        setupState: "bootstrap_required",
        userCount
      };
    }

    if (companyCount > 0 && userCount > 0) {
      return {
        companyCount,
        reason: null,
        setupState: "ready",
        userCount
      };
    }

    return {
      companyCount,
      reason:
        "Platform records are inconsistent. A company or user exists without the matching setup data.",
      setupState: "inconsistent",
      userCount
    };
  }

  async bootstrap(input: BootstrapPlatformInput): Promise<BootstrapPlatformResult> {
    const status = await this.getStatus();

    if (status.setupState === "ready") {
      throw new ConflictError("Yabil has already been initialized.");
    }

    if (status.setupState === "inconsistent") {
      throw new ConflictError(
        "Yabil setup is inconsistent and cannot be bootstrapped automatically."
      );
    }

    const companyName = input.companyName.trim();
    const adminDisplayName = input.adminDisplayName.trim();
    const adminUsername = input.adminUsername.trim().toLowerCase();

    if (!companyName) {
      throw new ValidationError("Company name is required.");
    }

    if (!adminDisplayName) {
      throw new ValidationError("Admin display name is required.");
    }

    if (!adminUsername) {
      throw new ValidationError("Admin username is required.");
    }

    const companyId = createSlug(companyName, "company");
    const databaseName = `yabil_${createSlug(companyName, "tenant").replace(/-/g, "_")}`;
    const passwordHash = await bcrypt.hash(input.adminPassword, 10);

    const company = await this.repositories.companies.upsert({
      databaseName,
      id: companyId,
      name: companyName
    });
    const user = await this.repositories.users.upsert({
      displayName: adminDisplayName,
      id: `user-${randomUUID()}`,
      passwordHash,
      status: "active",
      username: adminUsername
    });

    await this.repositories.userCompanies.upsert({
      companyId: company.id,
      id: `membership-${randomUUID()}`,
      role: "admin",
      userId: user.id
    });

    return {
      company: {
        databaseName: company.databaseName,
        id: company.id,
        name: company.name
      }
    };
  }
}

function createSlug(value: string, fallback: string) {
  const slug = value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

  return slug || fallback;
}
