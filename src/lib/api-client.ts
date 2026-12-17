import { z } from "zod";

export type FieldErrors = Record<string, string[] | undefined>;

export type ApiResult<T> =
  | { ok: true; data: T }
  | { ok: false; error: string; fields?: FieldErrors };

// Calls one of our API routes and returns the JSON, or the error the server sent.
export async function callApi<T>(method: string, path: string, body?: unknown): Promise<ApiResult<T>> {
  try {
    const response = await fetch(path, {
      method,
      headers: body === undefined ? undefined : { "content-type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const data = await response.json().catch(() => null);
    if (!response.ok) {
      return { ok: false, error: data?.error ?? "Something went wrong. Please try again.", fields: data?.fields };
    }
    return { ok: true, data };
  } catch {
    return { ok: false, error: "Cannot reach the server. Check your connection and try again." };
  }
}

// Runs the same Zod schema the server uses, so the messages match.
export function validate<S extends z.ZodType>(schema: S, values: unknown) {
  const result = schema.safeParse(values);
  if (result.success) return { data: result.data, fields: undefined };

  const { formErrors, fieldErrors } = z.flattenError(result.error);
  return { data: undefined, fields: fieldErrors as FieldErrors, message: formErrors[0] };
}
