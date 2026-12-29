import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import { randomUUID } from "node:crypto";

export const config = {
  matcher: [
    // Exclude static files from proxy
    "/((?!_next/static|_next/image|.*\\.png|.*\\.svg$).*)",
  ],
};

// A "%" not followed by two hex digits makes the URL undecodable, which
// Next.js answers with a 400. Redirect to the same path with it encoded.
const malformedPercent = /%(?![0-9A-Fa-f]{2})/;

const proxy = (request: NextRequest) => {
  const { pathname } = request.nextUrl;
  if (malformedPercent.test(pathname)) {
    const url = request.nextUrl.clone();
    url.pathname = pathname.replace(new RegExp(malformedPercent, "g"), "%25");
    return NextResponse.redirect(url);
  }

  const response = NextResponse.next();

  const uid = request.cookies.get("cid");
  const value = uid?.value ?? randomUUID();

  response.cookies.set("cid", value, {
    maxAge: 60 * 60 * 24 * 365, // reset 1-year expiry on each visit
    path: "/",
    sameSite: "strict",
    httpOnly: true,
    secure: true,
  });

  return response;
};

export default proxy;
