import { backendFetch } from "@/lib/server/backend";
import { clearSessionCookies, readSessionCookies } from "@/lib/server/session";

/** Ends the session on the backend and clears the cookies. */
export async function POST() {
  const { refreshToken } = await readSessionCookies();
  if (refreshToken) {
    await backendFetch("auth/logout", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ refresh_token: refreshToken }),
    }).catch(() => undefined);
  }
  await clearSessionCookies();
  return Response.json({ status: 200, message: "Success", data: null });
}
