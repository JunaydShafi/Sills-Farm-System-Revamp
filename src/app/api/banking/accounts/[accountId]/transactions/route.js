import { NextResponse } from "next/server";
import { createTransaction, getAccountActivity } from "@/lib/banking";
import { errorResponse, readAccountId, requireAdministrator } from "../../../shared";

export const runtime = "nodejs";

// Transactions for one account with the running balance.
export async function GET(request, { params }) {
  try {
    const auth = await requireAdministrator();
    if (auth.response) return auth.response;

    const { accountId, response } = await readAccountId(params);
    if (response) return response;

    return NextResponse.json(await getAccountActivity(accountId));
  } catch (error) {
    return errorResponse(error);
  }
}

// Write Check, Bank Transfer or Misc Transaction:
// { "kind": "check" | "transfer" | "misc", ...form fields }
export async function POST(request, { params }) {
  try {
    const auth = await requireAdministrator();
    if (auth.response) return auth.response;

    const { accountId, response } = await readAccountId(params);
    if (response) return response;

    // Reject requests originating from another site.
    const origin = request.headers.get("origin");
    if (!origin || origin !== new URL(request.url).origin) {
      return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
    }

    let body;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json({ error: "Invalid JSON request body." }, { status: 400 });
    }

    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return NextResponse.json({ error: "Invalid transaction." }, { status: 400 });
    }

    // Who entered it comes from the session, never from the request
    const message = await createTransaction(accountId, body.kind, body, auth.user.name);

    return NextResponse.json({ success: true, message }, { status: 201 });
  } catch (error) {
    return errorResponse(error);
  }
}
