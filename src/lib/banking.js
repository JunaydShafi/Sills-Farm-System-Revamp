import { randomUUID } from "node:crypto";
import { prisma } from "./prisma";
import { formatCents, validateTransaction } from "./bankingValidation";

// Thrown for problems the user can fix (shown on the page as-is).
export class BankingError extends Error {
  constructor(status, message, errors) {
    super(message);
    this.status = status;
    this.errors = errors;
  }
}

// Decimal columns arrive as Prisma Decimals; keep money as whole cents in the app.
function toCents(decimal) {
  return Math.round(Number(decimal.toString()) * 100);
}

function centsToDecimalString(cents) {
  return (cents / 100).toFixed(2);
}

function toDateString(date) {
  return date.toISOString().slice(0, 10);
}

// Active accounts with their current balance, for the account selector.
export async function listBankAccounts() {
  const [accounts, totals] = await Promise.all([
    prisma.bank_accounts.findMany({
      where: { is_active: true },
      select: { id: true, account_number: true, name: true, opening_balance: true },
      orderBy: { account_number: "asc" },
    }),
    prisma.bank_transactions.groupBy({
      by: ["bank_account_id"],
      _sum: { deposit_amount: true, payment_amount: true },
    }),
  ]);

  const totalsById = new Map(totals.map((row) => [row.bank_account_id, row._sum]));

  return accounts.map((account) => {
    const sums = totalsById.get(account.id);
    const balanceCents =
      toCents(account.opening_balance) +
      (sums ? toCents(sums.deposit_amount ?? 0) - toCents(sums.payment_amount ?? 0) : 0);

    return {
      id: account.id,
      number: account.account_number,
      name: account.name,
      balance: formatCents(balanceCents),
    };
  });
}

async function findActiveAccount(db, accountId) {
  const account = await db.bank_accounts.findUnique({
    where: { id: accountId },
    select: { id: true, account_number: true, name: true, opening_balance: true, is_active: true },
  });

  if (!account || !account.is_active) {
    throw new BankingError(404, "This bank account was not found.");
  }

  return account;
}

// Next check number for an account: one more than the highest used, starting at 2001.
async function suggestCheckNumber(db, accountId) {
  const checks = await db.bank_transactions.findMany({
    where: { bank_account_id: accountId, transaction_type: "Check" },
    select: { reference: true },
  });

  const highest = checks.reduce((max, check) => {
    const number = Number(check.reference.replace(/^CHK-/, ""));
    return Number.isInteger(number) ? Math.max(max, number) : max;
  }, 2000);

  return highest + 1;
}

// All transactions for one account, oldest first, with the running balance.
export async function getAccountActivity(accountId) {
  const account = await findActiveAccount(prisma, accountId);

  const [transactions, nextCheckNumber] = await Promise.all([
    prisma.bank_transactions.findMany({
      where: { bank_account_id: accountId },
      orderBy: [{ transaction_date: "asc" }, { id: "asc" }],
      select: {
        id: true,
        transaction_date: true,
        reference: true,
        transaction_type: true,
        description: true,
        payee: true,
        deposit_amount: true,
        payment_amount: true,
        created_by: true,
        created_at: true,
        transfer_account: { select: { account_number: true, name: true } },
      },
    }),
    suggestCheckNumber(prisma, accountId),
  ]);

  const openingCents = toCents(account.opening_balance);
  let balanceCents = openingCents;

  const rows = transactions.map((transaction) => {
    const depositCents = toCents(transaction.deposit_amount);
    const paymentCents = toCents(transaction.payment_amount);
    balanceCents += depositCents - paymentCents;

    return {
      id: transaction.id,
      date: toDateString(transaction.transaction_date),
      reference: transaction.reference,
      type: transaction.transaction_type,
      description: transaction.description,
      payee: transaction.payee,
      deposit: depositCents ? formatCents(depositCents) : "",
      payment: paymentCents ? formatCents(paymentCents) : "",
      balance: formatCents(balanceCents),
      transferAccount: transaction.transfer_account
        ? `${transaction.transfer_account.account_number} · ${transaction.transfer_account.name}`
        : null,
      createdBy: transaction.created_by,
      createdAt: transaction.created_at.toISOString(),
    };
  });

  return {
    account: {
      id: account.id,
      number: account.account_number,
      name: account.name,
      openingBalance: formatCents(openingCents),
    },
    transactions: rows,
    balance: formatCents(balanceCents),
    nextCheckNumber,
  };
}

// Saves a Write Check, Bank Transfer or Misc Transaction for `accountId`.
export async function createTransaction(accountId, kind, input, createdBy) {
  const { record, errors } = validateTransaction(kind, input, accountId);

  if (Object.keys(errors).length > 0) {
    throw new BankingError(400, "Please correct the highlighted fields.", errors);
  }

  return prisma.$transaction(async (tx) => {
    await findActiveAccount(tx, accountId);

    const amount = centsToDecimalString(record.amountCents);
    const base = {
      transaction_date: new Date(`${record.date}T00:00:00Z`),
      created_by: createdBy,
    };

    if (kind === "check") {
      const reference = `CHK-${record.checkNumber}`;
      const used = await tx.bank_transactions.findUnique({
        where: { bank_account_id_reference: { bank_account_id: accountId, reference } },
        select: { id: true },
      });

      if (used) {
        throw new BankingError(400, "Please correct the highlighted fields.", {
          checkNumber: `Check #${record.checkNumber} has already been written from this account.`,
        });
      }

      await tx.bank_transactions.create({
        data: {
          ...base,
          bank_account_id: accountId,
          reference,
          transaction_type: "Check",
          payee: record.payee,
          description: record.description || `Check to ${record.payee}`,
          payment_amount: amount,
        },
      });

      return `Check #${record.checkNumber} written.`;
    }

    if (kind === "misc") {
      // Reference is MSC-<id>, so the row is saved first, then numbered
      const created = await tx.bank_transactions.create({
        data: {
          ...base,
          bank_account_id: accountId,
          reference: `TMP-${randomUUID().slice(0, 24)}`,
          transaction_type: "Misc",
          description: record.description,
          deposit_amount: record.direction === "Deposit" ? amount : "0",
          payment_amount: record.direction === "Payment" ? amount : "0",
        },
        select: { id: true },
      });

      await tx.bank_transactions.update({
        where: { id: created.id },
        data: { reference: `MSC-${1000 + created.id}` },
      });

      return "Miscellaneous transaction saved.";
    }

    // Transfer: money out of this account and into the other, as one linked pair
    const toAccount = await tx.bank_accounts.findUnique({
      where: { id: record.toAccountId },
      select: { id: true, is_active: true },
    });

    if (!toAccount || !toAccount.is_active) {
      throw new BankingError(400, "Please correct the highlighted fields.", {
        toAccountId: "The account to transfer to was not found.",
      });
    }

    const transferId = randomUUID();
    const pair = {
      ...base,
      transaction_type: "Transfer",
      description: record.description,
      transfer_id: transferId,
    };

    const outgoing = await tx.bank_transactions.create({
      data: {
        ...pair,
        bank_account_id: accountId,
        reference: `TMP-${randomUUID().slice(0, 24)}`,
        payment_amount: amount,
        transfer_account_id: record.toAccountId,
      },
      select: { id: true },
    });

    const reference = `TRF-${1000 + outgoing.id}`;

    await tx.bank_transactions.update({
      where: { id: outgoing.id },
      data: { reference },
    });

    await tx.bank_transactions.create({
      data: {
        ...pair,
        bank_account_id: record.toAccountId,
        reference,
        deposit_amount: amount,
        transfer_account_id: accountId,
      },
    });

    return "Transfer saved.";
  });
}
