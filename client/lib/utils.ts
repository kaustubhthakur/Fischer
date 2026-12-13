export const safeRedirect = (value: string | null, fallback = "/dashboard") =>
  value &&
  value.startsWith("/") &&
  !value.startsWith("//") &&
  !value.startsWith("/\\")
    ? value
    : fallback;