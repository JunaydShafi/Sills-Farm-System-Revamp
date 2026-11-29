"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import SidebarLayout, { PageTitle } from "../../../SidebarLayout";
import { validateTransaction } from "@/lib/bankingValidation";

const cellStyle = "border-x border-gray-300 px-2 py-1.5";

const buttonStyle =
  "rounded-md border border-gray-400 bg-white px-5 py-1.5 text-sm font-semibold text-green-950 hover:bg-emerald-50 disabled:cursor-not-allowed disabled:opacity-50";

const inputStyle =
  "w-full rounded-md border border-gray-300 bg-white px-3 py-1.5 text-sm text-black outline-none focus:border-emerald-600";

const panelTitles = {
  check: "Write Check",
  transfer: "Bank Transfer",
  misc: "Misc Transaction",
};

// 2026-09-14 -> 09/14/26, without time zone shifts
function formatDate(value) {
  const [year, month, day] = value.split("-");
  return `${month}/${day}/${year.slice(2)}`;
}

function today() {
  return new Date().toLocaleDateString("en-CA");
}

async function requestJson(url, options) {
  const response = await fetch(url, { cache: "no-store", ...options });
  const data = await response.json();

  if (!response.ok) {
    const error = new Error(data.error || "Something went wrong.");
    error.fieldErrors = data.errors ?? {};
    throw error;
  }

  return data;
}

function Field({ label, htmlFor, error, children }) {
  return (
    <div>
      <label htmlFor={htmlFor} className="mb-1 block text-sm font-bold text-black">
        {label}
      </label>
      {children}
      {error && <p className="mt-1 text-xs text-red-700">{error}</p>}
    </div>
  );
}

export default function ViewBankingPage() {
  const [accounts, setAccounts] = useState([]);
  const [accountId, setAccountId] = useState("");
  const [activity, setActivity] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [selectedId, setSelectedId] = useState(null);

  // Open panel: "details", "check", "transfer", "misc" or null
  const [panel, setPanel] = useState(null);
  const [form, setForm] = useState({});
  const [fieldErrors, setFieldErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState("");
  const [message, setMessage] = useState("");

  const loadActivity = useCallback((id) => {
    if (!id) return Promise.resolve();

    setLoading(true);
    return requestJson(`/api/banking/accounts/${id}/transactions`)
      .then((data) => {
        setActivity(data);
        setLoadError("");
      })
      .catch((error) => {
        setActivity(null);
        setLoadError(error.message);
      })
      .finally(() => setLoading(false));
  }, []);

  const loadAccounts = useCallback(() => {
    return requestJson("/api/banking/accounts")
      .then((data) => {
        setAccounts(data.accounts);
        return data.accounts;
      })
      .catch((error) => {
        setLoadError(error.message);
        return [];
      });
  }, []);

  // Load the accounts, then show the first one
  useEffect(() => {
    loadAccounts().then((loaded) => {
      if (loaded.length > 0) {
        const firstId = String(loaded[0].id);
        setAccountId(firstId);
        loadActivity(firstId);
      } else {
        setLoading(false);
      }
    });
  }, [loadAccounts, loadActivity]);

  function closePanel() {
    setPanel(null);
    setFieldErrors({});
    setSaveError("");
  }

  function changeAccount(id) {
    setAccountId(id);
    setSelectedId(null);
    setMessage("");
    closePanel();
    loadActivity(id);
  }

  function openForm(kind) {
    setMessage("");
    setFieldErrors({});
    setSaveError("");
    setForm(
      kind === "check"
        ? { date: today(), checkNumber: String(activity?.nextCheckNumber ?? ""), payee: "", amount: "", description: "" }
        : kind === "transfer"
          ? { date: today(), toAccountId: "", amount: "", description: "" }
          : { date: today(), direction: "Payment", amount: "", description: "" },
    );
    setPanel(kind);
  }

  function updateField(field, value) {
    setForm((previous) => ({ ...previous, [field]: value }));
    setFieldErrors((previous) => ({ ...previous, [field]: undefined }));
    setSaveError("");
  }

  async function saveTransaction(event) {
    event.preventDefault();

    // Same rules the server applies, checked first for instant feedback
    const { errors } = validateTransaction(panel, form, Number(accountId));
    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      setSaveError("Please correct the highlighted fields.");
      return;
    }

    setSaving(true);
    try {
      const data = await requestJson(`/api/banking/accounts/${accountId}/transactions`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ kind: panel, ...form }),
      });

      setMessage(data.message);
      closePanel();
      await Promise.all([loadActivity(accountId), loadAccounts()]);
    } catch (error) {
      setFieldErrors(error.fieldErrors ?? {});
      setSaveError(error.message);
    } finally {
      setSaving(false);
    }
  }

  const transactions = activity?.transactions ?? [];
  const selected = transactions.find((transaction) => transaction.id === selectedId) ?? null;
  const otherAccounts = accounts.filter((account) => String(account.id) !== accountId);
  const hasAccount = Boolean(activity);

  return (
    <SidebarLayout>
      <PageTitle
        title="View Banking"
        subtitle="Review account transactions and balances."
      />

      {/* Account selection */}
      <label className="mb-4 flex items-center gap-5 text-sm font-bold text-black">
        Account
        <select
          value={accountId}
          onChange={(event) => changeAccount(event.target.value)}
          disabled={accounts.length === 0}
          className="w-full max-w-[330px] rounded-md border border-gray-300 bg-white px-3 py-1.5 font-normal text-black outline-none focus:border-emerald-600"
        >
          {accounts.length === 0 && <option value="">No bank accounts</option>}
          {accounts.map((account) => (
            <option key={account.id} value={account.id}>
              {account.number} · {account.name}
            </option>
          ))}
        </select>
      </label>

      {loadError && (
        <p role="alert" className="mb-3 rounded-md border border-red-300 bg-red-50 p-3 text-sm text-red-800">
          {loadError}
        </p>
      )}

      {!loading && !loadError && accounts.length === 0 && (
        <p className="mb-3 rounded-md border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">
          No bank accounts have been set up yet.
        </p>
      )}

      {/* Transactions table */}
      <div className="overflow-x-auto border border-gray-400">
        <table className="w-full min-w-[640px] border-collapse text-left text-xs text-black">
          <thead>
            <tr className="bg-gray-100">
              {["Date", "Ref #", "Type", "Description"].map((heading) => (
                <th key={heading} className={`${cellStyle} border-b border-gray-400 py-2 font-bold`}>
                  {heading}
                </th>
              ))}
              {["Deposit", "Payment", "Balance"].map((heading) => (
                <th key={heading} className={`${cellStyle} border-b border-gray-400 py-2 text-right font-bold`}>
                  {heading}
                </th>
              ))}
            </tr>
          </thead>

          <tbody>
            {transactions.map((transaction) => (
              <tr
                key={transaction.id}
                onClick={() => {
                  setSelectedId(transaction.id);
                  setMessage("");
                  if (panel === "details") return;
                  closePanel();
                }}
                className={`cursor-pointer ${
                  selectedId === transaction.id ? "bg-emerald-100" : "even:bg-gray-100 hover:bg-emerald-50"
                }`}
              >
                <td className={cellStyle}>{formatDate(transaction.date)}</td>
                <td className={cellStyle}>{transaction.reference}</td>
                <td className={cellStyle}>{transaction.type}</td>
                <td className={cellStyle}>{transaction.description}</td>
                <td className={`${cellStyle} text-right text-emerald-700`}>
                  {transaction.deposit || <span className="text-gray-700">—</span>}
                </td>
                <td className={`${cellStyle} text-right`}>{transaction.payment || "—"}</td>
                <td className={`${cellStyle} text-right`}>{transaction.balance}</td>
              </tr>
            ))}

            {transactions.length === 0 && (
              <tr>
                <td colSpan={7} className="px-3 py-8 text-center text-gray-500">
                  {loading ? "Loading transactions..." : "No transactions for this account."}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Totals */}
      <div className="mt-2 flex items-center justify-between text-xs text-gray-700">
        <p>
          Showing {transactions.length} transactions
          {hasAccount && ` · Opening balance $${activity.account.openingBalance}`}
        </p>
        <p className="text-sm font-bold text-emerald-700">
          Balance: ${activity?.balance ?? "0.00"}
        </p>
      </div>

      {message && (
        <p role="status" className="mt-3 rounded-md border border-emerald-300 bg-emerald-50 p-3 text-sm text-emerald-900">
          {message}
        </p>
      )}

      {/* Actions */}
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-gray-300 pt-3">
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => {
              setMessage("");
              setPanel("details");
            }}
            disabled={!selected}
            title={selected ? undefined : "Select a transaction first"}
            className="rounded-md border border-emerald-700 bg-emerald-600 px-10 py-1.5 text-sm font-semibold text-white hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            Details
          </button>
          <button
            type="button"
            onClick={() => openForm("transfer")}
            disabled={!hasAccount || otherAccounts.length === 0}
            className={buttonStyle}
          >
            Bank Transfers
          </button>
          <button type="button" onClick={() => openForm("misc")} disabled={!hasAccount} className={buttonStyle}>
            Misc Transaction
          </button>
          <button type="button" onClick={() => openForm("check")} disabled={!hasAccount} className={buttonStyle}>
            Write Check
          </button>
        </div>

        <Link
          href="/main-dashboard"
          className="rounded-md border border-gray-800 bg-white px-10 py-1.5 text-sm font-semibold text-black hover:bg-gray-100"
        >
          Exit
        </Link>
      </div>

      {/* Transaction details */}
      {panel === "details" && selected && (
        <div className="mt-4 rounded-md border border-gray-300 bg-gray-50 p-4 text-sm text-black">
          <h3 className="mb-3 font-bold">Transaction {selected.reference}</h3>
          <dl className="grid gap-x-6 gap-y-2 sm:grid-cols-[160px_1fr]">
            <dt className="font-bold">Date</dt>
            <dd>{formatDate(selected.date)}</dd>
            <dt className="font-bold">Type</dt>
            <dd>{selected.type}</dd>
            {selected.payee && (
              <>
                <dt className="font-bold">Paid to</dt>
                <dd>{selected.payee}</dd>
              </>
            )}
            {selected.transferAccount && (
              <>
                <dt className="font-bold">{selected.deposit ? "Transferred from" : "Transferred to"}</dt>
                <dd>{selected.transferAccount}</dd>
              </>
            )}
            <dt className="font-bold">Description</dt>
            <dd>{selected.description}</dd>
            <dt className="font-bold">{selected.deposit ? "Deposit" : "Payment"}</dt>
            <dd>${selected.deposit || selected.payment}</dd>
            <dt className="font-bold">Balance after</dt>
            <dd>${selected.balance}</dd>
            <dt className="font-bold">Entered by</dt>
            <dd>
              {selected.createdBy} on {new Date(selected.createdAt).toLocaleString()}
            </dd>
          </dl>
          <button
            type="button"
            onClick={closePanel}
            className="mt-4 rounded-md border border-gray-400 bg-white px-8 py-1.5 text-sm font-semibold text-green-950 hover:bg-emerald-50"
          >
            Close
          </button>
        </div>
      )}

      {/* Write Check / Bank Transfer / Misc Transaction */}
      {panelTitles[panel] && hasAccount && (
        <form
          onSubmit={saveTransaction}
          noValidate
          className="mt-4 rounded-md border border-gray-300 bg-gray-50 p-4"
        >
          <h3 className="mb-3 font-bold text-black">
            {panelTitles[panel]} · {activity.account.number} {activity.account.name}
          </h3>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Field label="Date" htmlFor="date" error={fieldErrors.date}>
              <input
                id="date"
                type="date"
                value={form.date}
                onChange={(event) => updateField("date", event.target.value)}
                className={inputStyle}
              />
            </Field>

            {panel === "check" && (
              <>
                <Field label="Check #" htmlFor="checkNumber" error={fieldErrors.checkNumber}>
                  <input
                    id="checkNumber"
                    type="number"
                    min="1"
                    step="1"
                    value={form.checkNumber}
                    onChange={(event) => updateField("checkNumber", event.target.value)}
                    className={inputStyle}
                  />
                </Field>
                <Field label="Pay to the order of" htmlFor="payee" error={fieldErrors.payee}>
                  <input
                    id="payee"
                    type="text"
                    maxLength={150}
                    value={form.payee}
                    onChange={(event) => updateField("payee", event.target.value)}
                    className={inputStyle}
                  />
                </Field>
              </>
            )}

            {panel === "transfer" && (
              <Field label="Transfer to" htmlFor="toAccountId" error={fieldErrors.toAccountId}>
                <select
                  id="toAccountId"
                  value={form.toAccountId}
                  onChange={(event) => updateField("toAccountId", event.target.value)}
                  className={inputStyle}
                >
                  <option value="">Select an account...</option>
                  {otherAccounts.map((account) => (
                    <option key={account.id} value={account.id}>
                      {account.number} · {account.name}
                    </option>
                  ))}
                </select>
              </Field>
            )}

            {panel === "misc" && (
              <Field label="Money in or out" htmlFor="direction" error={fieldErrors.direction}>
                <select
                  id="direction"
                  value={form.direction}
                  onChange={(event) => updateField("direction", event.target.value)}
                  className={inputStyle}
                >
                  <option value="Payment">Payment (money out)</option>
                  <option value="Deposit">Deposit (money in)</option>
                </select>
              </Field>
            )}

            <Field label="Amount ($)" htmlFor="amount" error={fieldErrors.amount}>
              <input
                id="amount"
                type="text"
                inputMode="decimal"
                placeholder="0.00"
                value={form.amount}
                onChange={(event) => updateField("amount", event.target.value)}
                className={inputStyle}
              />
            </Field>

            <div className="sm:col-span-2 lg:col-span-4">
              <Field
                label={panel === "check" ? "Memo (optional)" : "Description"}
                htmlFor="description"
                error={fieldErrors.description}
              >
                <input
                  id="description"
                  type="text"
                  maxLength={255}
                  value={form.description}
                  onChange={(event) => updateField("description", event.target.value)}
                  className={inputStyle}
                />
              </Field>
            </div>
          </div>

          {saveError && (
            <p role="alert" className="mt-3 text-sm text-red-700">
              {saveError}
            </p>
          )}

          <div className="mt-4 flex flex-wrap gap-2">
            <button
              type="submit"
              disabled={saving}
              className="rounded-md border border-emerald-700 bg-emerald-600 px-10 py-1.5 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
            >
              {saving ? "Saving..." : "Save"}
            </button>
            <button
              type="button"
              onClick={closePanel}
              className="rounded-md border border-gray-400 bg-white px-8 py-1.5 text-sm font-semibold text-green-950 hover:bg-emerald-50"
            >
              Cancel
            </button>
          </div>
        </form>
      )}
    </SidebarLayout>
  );
}
