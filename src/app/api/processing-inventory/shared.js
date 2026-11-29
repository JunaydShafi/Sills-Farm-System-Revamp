import { NextResponse } from "next/server";
import { databaseErrorResponse } from "@/lib/apiAuth";
import { ProcessInventoryError } from "@/lib/processInventory";

// Reads the process id from the URL. Returns { processId } or { response }.
export async function readProcessId(params) {
  const { processId: rawId } = await params;
  const processId = Number(rawId);

  if (!Number.isInteger(processId) || processId < 1) {
    return {
      response: NextResponse.json(
        { error: "Invalid processing record." },
        { status: 400 },
      ),
    };
  }

  return { processId };
}

// Reads a same-site JSON body. Returns { body } or { response }.
export async function readJsonBody(request) {
  // Reject requests originating from another site.
  const origin = request.headers.get("origin");
  if (!origin || origin !== new URL(request.url).origin) {
    return {
      response: NextResponse.json(
        { error: "Invalid request origin." },
        { status: 403 },
      ),
    };
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return {
      response: NextResponse.json(
        { error: "Invalid JSON request body." },
        { status: 400 },
      ),
    };
  }

  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return {
      response: NextResponse.json(
        { error: "Invalid request body." },
        { status: 400 },
      ),
    };
  }

  return { body };
}

// Problems the user can fix are returned as-is; anything else is logged.
export function errorResponse(error) {
  if (error instanceof ProcessInventoryError) {
    return NextResponse.json(
      { error: error.message, errors: error.errors },
      { status: error.status },
    );
  }

  return databaseErrorResponse(error, "Proc inventory");
}
