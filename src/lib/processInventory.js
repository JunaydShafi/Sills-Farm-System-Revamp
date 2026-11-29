import { prisma } from "./prisma";
import {
  calculateBulkLbs,
  validateBulkAdjustment,
  validateProcessDetails,
} from "./processInventoryValidation";

// Thrown for problems the user can fix (shown on the page as-is).
export class ProcessInventoryError extends Error {
  constructor(status, message, errors) {
    super(message);
    this.status = status;
    this.errors = errors;
  }
}

// Bagged pounds, bags still in Bag Inventory, and adjustment pounds for each
// process, from the bagging, bag sales and adjustment records.
async function loadTotals(db, processIds) {
  const items = await db.bag_inventory_items.findMany({
    where: processIds ? { process_id: { in: processIds } } : undefined,
    select: { id: true, process_id: true, factor_lbs: true },
  });
  const itemIds = items.map((item) => item.id);

  const [bagged, sold, adjustments] = await Promise.all([
    db.bagging_records.groupBy({
      by: ["inventory_item_id"],
      where: { status: "Completed", inventory_item_id: { in: itemIds } },
      _sum: { quantity: true },
    }),
    db.bag_sales.groupBy({
      by: ["inventory_item_id"],
      where: { inventory_item_id: { in: itemIds } },
      _sum: { units_sold: true },
    }),
    db.process_bulk_adjustments.groupBy({
      by: ["process_id"],
      where: processIds ? { process_id: { in: processIds } } : undefined,
      _sum: { adjustment_lbs: true },
    }),
  ]);

  const baggedById = new Map(bagged.map((row) => [row.inventory_item_id, row._sum.quantity ?? 0]));
  const soldById = new Map(sold.map((row) => [row.inventory_item_id, row._sum.units_sold ?? 0]));
  const totals = new Map();

  function totalsFor(processId) {
    if (!totals.has(processId)) {
      totals.set(processId, { baggedLbs: 0, bagsInInventory: 0, adjustmentLbs: 0 });
    }
    return totals.get(processId);
  }

  for (const item of items) {
    const bagsMade = baggedById.get(item.id) ?? 0;
    const process = totalsFor(item.process_id);

    process.baggedLbs += bagsMade * item.factor_lbs;
    process.bagsInInventory += bagsMade - (soldById.get(item.id) ?? 0);
  }

  for (const row of adjustments) {
    totalsFor(row.process_id).adjustmentLbs += row._sum.adjustment_lbs ?? 0;
  }

  return (processId) =>
    totals.get(processId) ?? { baggedLbs: 0, bagsInInventory: 0, adjustmentLbs: 0 };
}

const processSelect = {
  id: true,
  process_number: true,
  description: true,
  process_inventory: {
    select: {
      sale_item_id: true,
      m_status: true,
      proc_out_lbs: true,
      rerun_lbs: true,
      sold_lbs: true,
      is_closed: true,
      close_error_lbs: true,
      sale_items: { select: { item_code: true, name: true } },
    },
  },
};

// One Proc Inventory row. Processes without a saved row show as Clean with 0 lbs.
function toRow(process, totals) {
  const inventory = process.process_inventory;
  const closed = inventory?.is_closed ?? false;
  const values = {
    procOutLbs: inventory?.proc_out_lbs ?? 0,
    rerunLbs: inventory?.rerun_lbs ?? 0,
    soldLbs: inventory?.sold_lbs ?? 0,
    baggedLbs: totals.baggedLbs,
    adjustmentLbs: totals.adjustmentLbs,
  };

  return {
    processId: process.id,
    proc: process.process_number,
    description: process.description,
    productId: inventory?.sale_item_id ?? null,
    product: inventory?.sale_items?.name ?? "",
    productCode: inventory?.sale_items?.item_code ?? "",
    mStatus: inventory?.m_status ?? "Clean",
    closed,
    closeErrorLbs: inventory?.close_error_lbs ?? null,
    ...values,
    bagsInInventory: totals.bagsInInventory,
    bulkLbs: calculateBulkLbs({ ...values, closed }),
    // Bulk pounds left if the record were open; used when closing it
    openBulkLbs: calculateBulkLbs({ ...values, closed: false }),
  };
}

async function loadRow(db, processId) {
  const process = await db.processes.findUnique({
    where: { id: processId },
    select: processSelect,
  });

  if (!process) {
    throw new ProcessInventoryError(404, "This processing record no longer exists.");
  }

  const totalsFor = await loadTotals(db, [processId]);

  return toRow(process, totalsFor(processId));
}

function requireOpen(row, action) {
  if (row.closed) {
    throw new ProcessInventoryError(
      409,
      `Proc ${row.proc} is closed. Reopen it before you ${action}.`,
    );
  }
}

// Every processing record with its calculated pounds, by proc number.
export async function listProcessInventory() {
  const [processes, totalsFor] = await Promise.all([
    prisma.processes.findMany({
      select: processSelect,
      orderBy: { process_number: "asc" },
    }),
    loadTotals(prisma),
  ]);

  return processes.map((process) => toRow(process, totalsFor(process.id)));
}

// Product choices for the filter and the detail form.
export async function listProducts() {
  const products = await prisma.sale_items.findMany({
    select: { id: true, item_code: true, name: true },
    orderBy: { item_code: "asc" },
  });

  return products.map((product) => ({
    id: product.id,
    code: product.item_code,
    name: product.name,
  }));
}

// Save status, product and pounds from the Proc detail form.
export async function updateProcessDetails(processId, input) {
  return prisma.$transaction(async (tx) => {
    const current = await loadRow(tx, processId);
    requireOpen(current, "edit it");

    const { record, errors } = validateProcessDetails(input, current);

    if (record.productId) {
      const product = await tx.sale_items.findUnique({
        where: { id: record.productId },
        select: { id: true },
      });
      if (!product) errors.productId = "Selected product was not found.";
    }

    if (Object.keys(errors).length > 0) {
      throw new ProcessInventoryError(400, "Please correct the highlighted fields.", errors);
    }

    const data = {
      sale_item_id: record.productId,
      m_status: record.mStatus,
      proc_out_lbs: record.procOutLbs,
      rerun_lbs: record.rerunLbs,
      sold_lbs: record.soldLbs,
    };

    await tx.process_inventory.upsert({
      where: { process_id: processId },
      update: data,
      create: { process_id: processId, ...data },
    });

    return loadRow(tx, processId);
  });
}

// Close: any bulk pounds still left are recorded as the close error.
export async function closeProcess(processId) {
  return prisma.$transaction(async (tx) => {
    const current = await loadRow(tx, processId);

    if (current.closed) {
      throw new ProcessInventoryError(409, `Proc ${current.proc} is already closed.`);
    }

    if (current.bagsInInventory > 0) {
      throw new ProcessInventoryError(
        409,
        `Proc ${current.proc} still has ${current.bagsInInventory} bags in Bag Inventory. ` +
          "Sell or adjust them before closing.",
      );
    }

    const closeData = {
      is_closed: true,
      close_error_lbs: current.openBulkLbs,
      closed_at: new Date(),
    };

    await tx.process_inventory.upsert({
      where: { process_id: processId },
      update: closeData,
      create: { process_id: processId, ...closeData },
    });

    return loadRow(tx, processId);
  });
}

// Reopen: clears the close error so bulk pounds are calculated again.
export async function reopenProcess(processId) {
  return prisma.$transaction(async (tx) => {
    const current = await loadRow(tx, processId);

    if (!current.closed) {
      throw new ProcessInventoryError(409, `Proc ${current.proc} is already open.`);
    }

    await tx.process_inventory.update({
      where: { process_id: processId },
      data: { is_closed: false, close_error_lbs: null, closed_at: null },
    });

    return loadRow(tx, processId);
  });
}

// "Adjust Bulk lbs": records a + or - change to the bulk pounds with a reason.
export async function addBulkAdjustment(processId, input, adjustedBy) {
  return prisma.$transaction(async (tx) => {
    const current = await loadRow(tx, processId);
    requireOpen(current, "adjust it");

    const { record, errors } = validateBulkAdjustment(input, current.bulkLbs);

    if (Object.keys(errors).length > 0) {
      throw new ProcessInventoryError(400, "Please correct the highlighted fields.", errors);
    }

    await tx.process_bulk_adjustments.create({
      data: {
        process_id: processId,
        adjustment_lbs: record.adjustmentLbs,
        reason: record.reason,
        adjusted_by: adjustedBy,
      },
    });

    return loadRow(tx, processId);
  });
}

// Bagging can't be recorded against a closed processing record.
export async function isProcessClosed(processId) {
  const inventory = await prisma.process_inventory.findUnique({
    where: { process_id: processId },
    select: { is_closed: true },
  });

  return inventory?.is_closed ?? false;
}
