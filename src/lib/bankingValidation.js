// Shared by the View Banking forms and the banking API so both apply the same rules.
// Keep this file free of server-only imports.

// Money is handled as whole cents to avoid rounding errors.
const MAX_AMOUNT_CENTS = 100000000000; // $1,000,000,000.00

export const TRANSACTION_KINDS = ["check", "transfer", "misc"];

// "1,250.5" -> 125050. Returns NaN for anything that isn't a plain amount.
export function parseAmountToCents(value) {
  if (typeof value === "number") {
    value = String(value);
  }

  if (typeof value !== "string") {
    return NaN;
  }

  const cleaned = value.trim().replace(/,/g, "").replace(/^\$/, "");

  if (!/^\d+(\.\d{1,2})?$/.test(cleaned)) {
    return NaN;
  }

  const [dollars, fraction = ""] = cleaned.split(".");
  return Number(dollars) * 100 + Number(fraction.padEnd(2, "0"));
}

// 125050 -> "1,250.50"
export function formatCents(cents) {
  const sign = cents < 0 ? "-" : "";
  const absolute = Math.abs(cents);
  const dollars = Math.floor(absolute / 100).toLocaleString("en-US");

  return `${sign}${dollars}.${String(absolute % 100).padStart(2, "0")}`;
}

function isRealDate(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }

  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(value);
}

function readText(value) {
  return typeof value === "string" ? value.trim() : "";
}

function readId(value) {
  const id = typeof value === "number" ? value : Number(String(value ?? "").trim());
  return Number.isInteger(id) && id > 0 ? id : NaN;
}

// Validates a Write Check, Bank Transfer or Misc Transaction form.
// `fromAccountId` is the account selected on View Banking.
// Returns { record, errors }; record is only safe to save when errors is empty.
export function validateTransaction(kind, input, fromAccountId) {
  const errors = {};
  const record = { kind };

  if (!TRANSACTION_KINDS.includes(kind)) {
    return { record, errors: { kind: "Unknown transaction type." } };
  }

  // Date: required, real calendar date from the date picker
  const date = readText(input.date);
  if (!date) {
    errors.date = "Date is required.";
  } else if (!isRealDate(date)) {
    errors.date = "Enter a valid date.";
  } else {
    record.date = date;
  }

  // Amount: required, positive, at most two decimal places
  const amountText = readText(String(input.amount ?? ""));
  const amountCents = parseAmountToCents(amountText);
  if (!amountText) {
    errors.amount = "Amount is required.";
  } else if (Number.isNaN(amountCents)) {
    errors.amount = "Enter an amount like 1250 or 1250.50 (no negative numbers).";
  } else if (amountCents === 0) {
    errors.amount = "Amount must be more than 0.";
  } else if (amountCents > MAX_AMOUNT_CENTS) {
    errors.amount = "Amount cannot be more than $1,000,000,000.00.";
  } else {
    record.amountCents = amountCents;
  }

  // Description / memo
  const description = readText(input.description);
  if (description.length > 255) {
    errors.description = "Description must be 255 characters or fewer.";
  } else if (!description && kind !== "check") {
    errors.description = "Description is required.";
  } else {
    record.description = description;
  }

  if (kind === "check") {
    const checkNumber = readId(input.checkNumber);
    if (!readText(String(input.checkNumber ?? ""))) {
      errors.checkNumber = "Check # is required.";
    } else if (Number.isNaN(checkNumber) || checkNumber > 99999999) {
      errors.checkNumber = "Check # must be a whole number.";
    } else {
      record.checkNumber = checkNumber;
    }

    const payee = readText(input.payee);
    if (!payee) {
      errors.payee = "Pay to the order of is required.";
    } else if (payee.length > 150) {
      errors.payee = "Payee must be 150 characters or fewer.";
    } else {
      record.payee = payee;
    }
  }

  if (kind === "transfer") {
    const toAccountId = readId(input.toAccountId);
    if (Number.isNaN(toAccountId)) {
      errors.toAccountId = "Select the account to transfer to.";
    } else if (toAccountId === fromAccountId) {
      errors.toAccountId = "Choose a different account than the one you are transferring from.";
    } else {
      record.toAccountId = toAccountId;
    }
  }

  if (kind === "misc") {
    if (input.direction !== "Deposit" && input.direction !== "Payment") {
      errors.direction = "Choose Deposit (money in) or Payment (money out).";
    } else {
      record.direction = input.direction;
    }
  }

  return { record, errors };
}
