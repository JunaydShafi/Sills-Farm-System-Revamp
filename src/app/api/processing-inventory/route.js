import { NextResponse } from "next/server";
import { requireActiveUser } from "@/lib/apiAuth";
import { listProcessInventory, listProducts } from "@/lib/processInventory";
import { errorResponse } from "./shared";

export const runtime = "nodejs";

// Every processing record with calculated pounds, plus product choices.
export async function GET() {
  try {
    const auth = await requireActiveUser();
    if (auth.response) return auth.response;

    const [records, products] = await Promise.all([
      listProcessInventory(),
      listProducts(),
    ]);

    return NextResponse.json({ records, products });
  } catch (error) {
    return errorResponse(error);
  }
}
