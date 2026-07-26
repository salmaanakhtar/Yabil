import { DomainError } from "@yabil/domain";
import { ZodError } from "zod";

export function normalizeError(error: unknown): {
  message: string;
  statusCode: number;
  code: string;
} {
  if (error instanceof DomainError) {
    return {
      code: error.code,
      message: error.message,
      statusCode: error.statusCode
    };
  }

  if (error instanceof ZodError) {
    return {
      code: "validation_error",
      message: error.issues.map((issue) => issue.message).join("; "),
      statusCode: 400
    };
  }

  if (hasClientStatusCode(error)) {
    return {
      code: typeof error.code === "string" ? error.code : "bad_request",
      message: error.message,
      statusCode: error.statusCode
    };
  }

  return {
    code: "internal_error",
    message: "An unexpected error occurred.",
    statusCode: 500
  };
}

function hasClientStatusCode(error: unknown): error is { code?: unknown; message: string; statusCode: number } {
  return typeof error === "object"
    && error !== null
    && "message" in error
    && typeof error.message === "string"
    && "statusCode" in error
    && typeof error.statusCode === "number"
    && error.statusCode >= 400
    && error.statusCode < 500;
}
