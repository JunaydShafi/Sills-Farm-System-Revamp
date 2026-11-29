import { NextResponse } from "next/server";
import { requireActiveUser } from "@/lib/apiAuth";
import {
  closeProcess,
  reopenProcess,
  updateProcessDetails,
} from "@/lib/processInventory";
import { errorResponse, readJsonBody, readProcessId } from "../shared";

export const runtime = "nodejs";

// Save status, product and pounds from the Proc detail form.
export async function PUT(request, { params }) {
  try {
    const auth = await requireActiveUser();
    if (auth.response) return auth.response;

    const { processId, response: idResponse } = await readProcessId(params);
    if (idResponse) return idResponse;

    const { body, response } = await readJsonBody(request);
    if (response) return response;

    const record = await updateProcessDetails(processId, body);

    return NextResponse.json({
      success: true,
      message: `Proc ${record.proc} saved.`,
      record,
    });
  } catch (error) {
    return errorResponse(error);
  }
}

// Close or reopen a processing record: { "action": "close" | "reopen" }.
export async function PATCH(request, { params }) {
  try {
    const auth = await requireActiveUser();
    if (auth.response) return auth.response;

    const { processId, response: idResponse } = await readProcessId(params);
    if (idResponse) return idResponse;

    const { body, response } = await readJsonBody(request);
    if (response) return response;

    if (body.action !== "close" && body.action !== "reopen") {
      return NextResponse.json(
        { error: 'Action must be "close" or "reopen".' },
        { status: 400 },
      );
    }

    const record =
      body.action === "close"
        ? await closeProcess(processId)
        : await reopenProcess(processId);

    return NextResponse.json({
      success: true,
      message: `Proc ${record.proc} ${body.action === "close" ? "closed" : "reopened"}.`,
      record,
    });
  } catch (error) {
    return errorResponse(error);
  }
}
