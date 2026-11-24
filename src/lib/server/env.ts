import "server-only";

/**
 * Server-side configuration. Read once; the browser never sees these values.
 */
export const serverEnv = {
  /** Origin of dating-backend, e.g. http://localhost:8080. */
  backendUrl: (process.env.BACKEND_URL ?? "http://localhost:8080").replace(/\/+$/, ""),
  /**
   * Session cookies are marked Secure (sent over HTTPS only) in production.
   * Set COOKIE_SECURE=false to run a production build over plain HTTP, e.g. on
   * a LAN address; browsers treat http://localhost as secure anyway.
   */
  secureCookies: process.env.COOKIE_SECURE
    ? process.env.COOKIE_SECURE === "true"
    : process.env.NODE_ENV === "production",
};
