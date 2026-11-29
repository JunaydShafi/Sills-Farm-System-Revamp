import { NextResponse } from "next/server";
import { listBankAccounts } from "@/lib/banking";
import { errorResponse, requireAdministrator } from "../shared";

export const runtime = "nodejs";

// Active bank accounts with their current balance, for the account selector.
export async function GET() {
  try {
    const auth = await requireAdministrator();
    if (auth.response) return auth.response;

    return NextResponse.json({ accounts: await listBankAccounts() });
  } catch (error) {
    return errorResponse(error);
  }
}
