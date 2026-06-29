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

  return {
    code: "internal_error",
    message: "An unexpected error occurred.",
    statusCode: 500
  };
}
