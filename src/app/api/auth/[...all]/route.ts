import { NextResponse } from "next/server";
import { toNextJsHandler } from "better-auth/next-js";
import { getAuth, authEnabled } from "@/lib/auth";

// Lazy: getAuth() throws when DATABASE_URL is missing. Without it we return
// a clean 503 instead of an unhandled 500 — the rest of the site keeps
// working in demo mode.
const handler = toNextJsHandler((request: Request) => {
  if (!authEnabled) {
    return Promise.resolve(
      NextResponse.json(
        { error: "Authentication is not configured", code: "AUTH_DISABLED" },
        { status: 503 }
      )
    );
  }
  return getAuth().handler(request);
});

export const { GET, POST, PATCH, PUT, DELETE } = handler;
