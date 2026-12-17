export function isUniqueViolation(error: unknown) {
  const databaseError = error as { code?: string; cause?: { code?: string } };
  return databaseError?.code === "23505" || databaseError?.cause?.code === "23505";
}