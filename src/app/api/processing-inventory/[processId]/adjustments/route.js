import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireActiveUser } from "@/lib/apiAuth";
import { addBulkAdjustment } from "@/lib/processInventory";
import { errorResponse, readJsonBody, readProcessId } from "../../shared";

export const runtime = "nodejs";

// "Adjust Bulk lbs": add or remove bulk pounds with a reason.
export async function POST(request, { params }) {
  try {
    const auth = await requireActiveUser();
    if (auth.response) return auth.response;

    const { processId, response: idResponse } = await readProcessId(params);
    if (idResponse) return idResponse;

    const { body, response } = await readJsonBody(request);
    if (response) return response;

    // Record who made the adjustment from the session, never from the request
    const user = await prisma.users.findUnique({
      where: { id: auth.userId },
      select: { name: true },
    });

    const record = await addBulkAdjustment(processId, body, user.name);

    return NextResponse.json(
      {
        success: true,
        message: `Bulk lbs adjusted for Proc ${record.proc}.`,
        record,
      },
      { status: 201 },
    );
  } catch (error) {
    return errorResponse(error);
  }
}
