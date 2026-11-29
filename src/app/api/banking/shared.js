import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { databaseErrorResponse, requireActiveUser } from "@/lib/apiAuth";
import { BankingError } from "@/lib/banking";

// Banking pages are Administrator-only, so their API is too.
// Returns { user } or { response } to send back right away.
export async function requireAdministrator() {
  const auth = await requireActiveUser();
  if (auth.response) return auth;

  const user = await prisma.users.findUnique({
    where: { id: auth.userId },
    select: { name: true, role: true },
  });

  if (!user || user.role !== "Administrator") {
    return {
      response: NextResponse.json(
        { error: "Only Administrators can use banking." },
        { status: 403 },
      ),
    };
  }

  return { user };
}

// Reads the account id from the URL. Returns { accountId } or { response }.
export async function readAccountId(params) {
  const { accountId: rawId } = await params;
  const accountId = Number(rawId);

  if (!Number.isInteger(accountId) || accountId < 1) {
    return {
      response: NextResponse.json({ error: "Invalid bank account." }, { status: 400 }),
    };
  }

  return { accountId };
}

// Problems the user can fix are returned as-is; anything else is logged.
export function errorResponse(error) {
  if (error instanceof BankingError) {
    return NextResponse.json(
      { error: error.message, errors: error.errors },
      { status: error.status },
    );
  }

  return databaseErrorResponse(error, "Banking");
}
