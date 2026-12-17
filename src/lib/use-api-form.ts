"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import type { z } from "zod";
import { useToast } from "@/components/toast";
import { callApi, validate, type FieldErrors } from "@/lib/api-client";

// Shared form logic: validate on the client, send to the API, show the result, refresh the page data.
export function useApiForm() {
  const router = useRouter();
  const showToast = useToast();
  const [fields, setFields] = useState<FieldErrors>();
  const [isSaving, setIsSaving] = useState(false);

  async function submit<T>(
    schema: z.ZodType,
    values: unknown,
    request: { method: string; path: string; success: string }
  ) {
    const checked = validate(schema, values);
    if (checked.fields) {
      setFields(checked.fields);
      showToast(checked.message ?? "Please check the highlighted fields.", "error");
      return null;
    }

    setIsSaving(true);
    const result = await callApi<T>(request.method, request.path, checked.data);
    setIsSaving(false);

    if (!result.ok) {
      setFields(result.fields);
      showToast(result.error, "error");
      return null;
    }
    setFields(undefined);
    showToast(request.success);
    router.refresh();
    return result.data;
  }

  return { fields, isSaving, submit };
}
