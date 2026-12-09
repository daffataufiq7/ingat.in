import { NextResponse } from "next/server";
import { ZodError } from "zod";

export function apiSuccess<T>(data: T, status = 200, meta?: Record<string, unknown>) {
  return NextResponse.json(
    {
      success: true,
      data,
      ...(meta ? { meta } : {}),
    },
    { status }
  );
}

export function apiError(
  message: string,
  status = 400,
  code = "BAD_REQUEST",
  details?: unknown
) {
  return NextResponse.json(
    {
      success: false,
      error: {
        code,
        message,
        ...(details ? { details } : {}),
      },
    },
    { status }
  );
}

export function handleApiException(err: unknown) {
  if (err instanceof ZodError) {
    const fieldErrors = err.flatten().fieldErrors;
    const firstMsg =
      err.errors[0]?.message || "Data yang dikirim tidak valid. Periksa kembali formulir Anda.";
    return apiError(firstMsg, 422, "VALIDATION_ERROR", fieldErrors);
  }

  if (err instanceof AppError) {
    return apiError(err.message, err.status, err.code);
  }

  console.error("[api-exception]", err);
  return apiError(
    "Terjadi kesalahan internal pada server. Silakan coba beberapa saat lagi.",
    500,
    "INTERNAL_SERVER_ERROR"
  );
}

export class AppError extends Error {
  status: number;
  code: string;

  constructor(message: string, status = 400, code = "APP_ERROR") {
    super(message);
    this.name = "AppError";
    this.status = status;
    this.code = code;
  }
}
