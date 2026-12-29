import { toNextJsHandler } from "better-auth/next-js";
import { getAuth } from "@/lib/auth";

// Lazy: getAuth() throws a clear error when DATABASE_URL is missing,
// which surfaces as a 500 on auth endpoints only — the rest of the site
// keeps working in demo mode.
const handler = toNextJsHandler((request: Request) => getAuth().handler(request));

export const { GET, POST, PATCH, PUT, DELETE } = handler;
