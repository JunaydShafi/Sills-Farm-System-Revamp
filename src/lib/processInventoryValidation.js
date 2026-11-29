// Shared by the Proc Inventory forms and API so both apply the same rules.
// Keep this file free of server-only imports.

export const PROCESS_STATUSES = ["Clean", "Rerun", "Screening"];

const MAX_LBS = 10000000;

function readWholeNumber(value) {
  if (typeof value === "number") {
    return Number.isInteger(value) ? value : NaN;
  }

  if (typeof value === "string" && /^-?\d+$/.test(value.trim())) {
    return Number(value.trim());
  }

  return NaN;
}

function isBlank(value) {
  return value === undefined || value === null || String(value).trim() === "";
}

// Bulk Inv lbs: pounds of bulk product still available for sale or bagging.
// A closed record has no bulk left; its leftover pounds are the close error.
export function calculateBulkLbs({ procOutLbs, rerunLbs, soldLbs, baggedLbs, adjustmentLbs, closed }) {
  if (closed) {
    return 0;
  }

  return procOutLbs - rerunLbs - soldLbs - baggedLbs + adjustmentLbs;
}

// Proc detail form. `current` holds the calculated bagged and adjustment
// pounds so the totals can be checked. Returns { record, errors }.
export function validateProcessDetails(input, current) {
  const errors = {};
  const record = {};

  if (!PROCESS_STATUSES.includes(input.mStatus)) {
    errors.mStatus = "Select a status.";
  } else {
    record.mStatus = input.mStatus;
  }

  // Product is optional until the process is assigned one
  if (isBlank(input.productId)) {
    record.productId = null;
  } else {
    const productId = readWholeNumber(input.productId);

    if (Number.isNaN(productId) || productId < 1) {
      errors.productId = "Select a valid product.";
    } else {
      record.productId = productId;
    }
  }

  const pounds = [
    ["procOutLbs", "Proc Out lbs"],
    ["rerunLbs", "Rerun lbs"],
    ["soldLbs", "Sold lbs"],
  ];

  for (const [field, label] of pounds) {
    if (isBlank(input[field])) {
      errors[field] = `${label} is required (enter 0 if none).`;
      continue;
    }

    const value = readWholeNumber(input[field]);

    if (Number.isNaN(value)) {
      errors[field] = `${label} must be a whole number of pounds.`;
    } else if (value < 0 || value > MAX_LBS) {
      errors[field] = `${label} must be between 0 and ${MAX_LBS}.`;
    } else {
      record[field] = value;
    }
  }

  // Pounds taken out can't be more than the pounds available
  if (Object.keys(errors).length === 0) {
    const bulkLbs = calculateBulkLbs({
      procOutLbs: record.procOutLbs,
      rerunLbs: record.rerunLbs,
      soldLbs: record.soldLbs,
      baggedLbs: current.baggedLbs,
      adjustmentLbs: current.adjustmentLbs,
      closed: false,
    });

    if (bulkLbs < 0) {
      errors.procOutLbs =
        `Rerun, sold and bagged pounds add up to ${-bulkLbs} lbs more than Proc Out ` +
        "plus adjustments. Check the amounts.";
    }
  }

  return { record, errors };
}

// "Adjust Bulk lbs" form. Returns { record, errors }.
export function validateBulkAdjustment(input, currentBulkLbs) {
  const errors = {};
  const record = {};

  if (isBlank(input.adjustmentLbs)) {
    errors.adjustmentLbs = "Adjustment is required.";
  } else {
    const adjustmentLbs = readWholeNumber(input.adjustmentLbs);

    if (Number.isNaN(adjustmentLbs)) {
      errors.adjustmentLbs = "Adjustment must be a whole number (use - to remove pounds).";
    } else if (adjustmentLbs === 0) {
      errors.adjustmentLbs = "Adjustment cannot be 0.";
    } else if (Math.abs(adjustmentLbs) > MAX_LBS) {
      errors.adjustmentLbs = `Adjustment must be between -${MAX_LBS} and ${MAX_LBS}.`;
    } else if (currentBulkLbs + adjustmentLbs < 0) {
      errors.adjustmentLbs = `Only ${currentBulkLbs} lbs of bulk inventory can be removed.`;
    } else {
      record.adjustmentLbs = adjustmentLbs;
    }
  }

  const reason = typeof input.reason === "string" ? input.reason.trim() : "";

  if (!reason) {
    errors.reason = "Reason is required.";
  } else if (reason.length > 255) {
    errors.reason = "Reason must be 255 characters or fewer.";
  } else {
    record.reason = reason;
  }

  return { record, errors };
}
