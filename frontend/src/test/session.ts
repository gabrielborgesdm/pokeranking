import type { Session } from "next-auth";

/** Controllable stand-in for the NextAuth session; reset between tests in setup.ts. */
export const sessionMock: {
  data: Session | null;
  status: "authenticated" | "unauthenticated" | "loading";
} = { data: null, status: "unauthenticated" };

export function resetSessionMock() {
  sessionMock.data = null;
  sessionMock.status = "unauthenticated";
}
