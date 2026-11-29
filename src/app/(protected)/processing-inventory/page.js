"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, ArrowRight } from "lucide-react";
import SidebarLayout, { PageTitle } from "../../SidebarLayout";
import ConfirmDialog from "../../ConfirmDialog";
import {
  PROCESS_STATUSES,
  validateBulkAdjustment,
  validateProcessDetails,
} from "@/lib/processInventoryValidation";

// Blank instead of 0 for pounds that haven't happened, as in the mockup
const blankIfZero = (value) => (value ? value : "");

const columns = [
  { label: "Proc", align: "text-left", value: (row) => row.proc },
  { label: "Description", align: "text-left", value: (row) => row.description },
  { label: "Product", align: "text-left", value: (row) => row.productCode },
  { label: "MStatus", align: "text-left", value: (row) => row.mStatus },
  {
    label: "Proc Close Error",
    align: "text-right",
    value: (row) => (row.closed ? row.closeErrorLbs : ""),
  },
  { label: "Proc Out lb", align: "text-right", value: (row) => row.procOutLbs },
  { label: "Rerun lb", align: "text-right", value: (row) => blankIfZero(row.rerunLbs) },
  { label: "Sold lbs", align: "text-right", value: (row) => blankIfZero(row.soldLbs) },
  { label: "Bulk Inv lbs", align: "text-right", value: (row) => row.bulkLbs },
  {
    label: "Bagged Inv",
    align: "text-right",
    value: (row) => blankIfZero(row.bagsInInventory),
  },
  { label: "Adj lbs", align: "text-right", value: (row) => blankIfZero(row.adjustmentLbs) },
];

const cellStyle = "border-x border-gray-300 px-2 py-1";

const rowsPerPage = 11;

const filterStyle =
  "w-full rounded-md border border-gray-400 bg-white px-2 py-1.5 text-sm text-black outline-none focus:border-emerald-600";

const inputStyle =
  "w-full rounded-md border border-gray-300 bg-white px-3 py-1.5 text-sm text-black outline-none focus:border-emerald-600";

const initialFilters = {
  proc: "",
  product: "",
  mStatus: "",
  openClosed: "",
};

const actionButtonStyle =
  "rounded-md border border-gray-400 bg-white px-5 py-1.5 text-sm font-semibold text-green-950 hover:bg-emerald-50 disabled:cursor-not-allowed disabled:opacity-50";

const pageButtonStyle =
  "flex items-center gap-1 rounded bg-gray-200 px-4 py-1.5 hover:bg-gray-300 disabled:opacity-50";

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

function sendJson(url, method, body) {
  return requestJson(url, {
    method,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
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

function matchesFilters(row, filters) {
  return (
    (!filters.proc || String(row.proc) === filters.proc) &&
    (!filters.product || String(row.productId) === filters.product) &&
    (!filters.mStatus || row.mStatus === filters.mStatus) &&
    (!filters.openClosed || (filters.openClosed === "Closed") === row.closed)
  );
}

export default function ProcInventoryPage() {
  const router = useRouter();

  const [records, setRecords] = useState([]);
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");

  // Filters only apply when Search is clicked
  const [draftFilters, setDraftFilters] = useState(initialFilters);
  const [filters, setFilters] = useState(initialFilters);
  const [page, setPage] = useState(1);
  const [selectedId, setSelectedId] = useState(null);

  // Open panel: "detail", "adjust" or null
  const [panel, setPanel] = useState(null);
  const [form, setForm] = useState({});
  const [fieldErrors, setFieldErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const [actionError, setActionError] = useState("");
  const [message, setMessage] = useState("");
  const [dialog, setDialog] = useState(null);

  const applyResult = useCallback((request) => {
    return request
      .then((data) => {
        setRecords(data.records);
        setProducts(data.products);
        setLoadError("");
      })
      .catch((error) => {
        setRecords([]);
        setLoadError(error.message || "Unable to load proc inventory.");
      })
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    applyResult(requestJson("/api/processing-inventory"));
  }, [applyResult]);

  function reload() {
    setLoading(true);
    return applyResult(requestJson("/api/processing-inventory"));
  }

  const selected = records.find((row) => row.processId === selectedId) ?? null;

  const filteredRecords = records.filter((row) => matchesFilters(row, filters));
  const pageCount = Math.max(1, Math.ceil(filteredRecords.length / rowsPerPage));
  const currentPage = Math.min(page, pageCount);
  const firstRow = (currentPage - 1) * rowsPerPage;
  const visibleRecords = filteredRecords.slice(firstRow, firstRow + rowsPerPage);

  function updateDraftFilter(field, value) {
    setDraftFilters((previous) => ({ ...previous, [field]: value }));
  }

  function search() {
    setFilters(draftFilters);
    setPage(1);
  }

  function clearFilters() {
    setDraftFilters(initialFilters);
    setFilters(initialFilters);
    setPage(1);
  }

  function updateField(field, value) {
    setForm((previous) => ({ ...previous, [field]: value }));
    setFieldErrors((previous) => ({ ...previous, [field]: undefined }));
    setActionError("");
  }

  function closePanel() {
    setPanel(null);
    setFieldErrors({});
    setActionError("");
  }

  function openDetail() {
    setForm({
      mStatus: selected.mStatus,
      productId: selected.productId ? String(selected.productId) : "",
      procOutLbs: String(selected.procOutLbs),
      rerunLbs: String(selected.rerunLbs),
      soldLbs: String(selected.soldLbs),
    });
    setFieldErrors({});
    setActionError("");
    setMessage("");
    setPanel("detail");
  }

  function openAdjust() {
    setForm({ adjustmentLbs: "", reason: "" });
    setFieldErrors({});
    setActionError("");
    setMessage("");
    setPanel("adjust");
  }

  // Runs a save/close/reopen request, then reloads the list
  async function runAction(request) {
    setSaving(true);
    setActionError("");

    try {
      const data = await request();
      setMessage(data.message);
      closePanel();
      await reload();
    } catch (error) {
      setFieldErrors(error.fieldErrors ?? {});
      setActionError(error.message);
    } finally {
      setSaving(false);
    }
  }

  function saveDetail(event) {
    event.preventDefault();

    // Same rules the server applies, checked first for instant feedback
    const { errors } = validateProcessDetails(form, selected);
    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      setActionError("Please correct the highlighted fields.");
      return;
    }

    runAction(() =>
      sendJson(`/api/processing-inventory/${selected.processId}`, "PUT", form),
    );
  }

  function saveAdjustment(event) {
    event.preventDefault();

    const { errors } = validateBulkAdjustment(form, selected.bulkLbs);
    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      setActionError("Please correct the highlighted fields.");
      return;
    }

    runAction(() =>
      sendJson(
        `/api/processing-inventory/${selected.processId}/adjustments`,
        "POST",
        form,
      ),
    );
  }

  function confirmCloseOrReopen(action) {
    closePanel();
    setMessage("");

    const leftover = selected.openBulkLbs;
    const closing = action === "close";

    setDialog({
      title: closing ? `Close Proc ${selected.proc}?` : `Reopen Proc ${selected.proc}?`,
      message: closing
        ? leftover === 0
          ? "Bulk inventory is 0, so the close error will be 0."
          : `${leftover} lbs of bulk inventory are left. They will be recorded as the close error.`
        : "The close error will be cleared and bulk inventory calculated again.",
      confirmLabel: closing ? "Close Item" : "Reopen Item",
      cancelLabel: "Cancel",
      onConfirm: () => {
        setDialog(null);
        runAction(() =>
          sendJson(`/api/processing-inventory/${selected.processId}`, "PATCH", {
            action,
          }),
        );
      },
    });
  }

  return (
    <SidebarLayout>
      <PageTitle
        title="Proc Inventory"
        subtitle="Process balances and closure status"
      />

      {/* Filters */}
      <div className="mb-3 grid grid-cols-2 items-end gap-3 md:grid-cols-[1fr_1fr_1fr_1fr_auto_auto]">
        <label className="text-sm font-bold text-black">
          Proc
          <select
            value={draftFilters.proc}
            onChange={(event) => updateDraftFilter("proc", event.target.value)}
            className={`${filterStyle} mt-1 font-normal`}
          >
            <option value="">All processes</option>
            {records.map((row) => (
              <option key={row.processId} value={row.proc}>
                {row.proc}
              </option>
            ))}
          </select>
        </label>

        <label className="text-sm font-bold text-black">
          Product
          <select
            value={draftFilters.product}
            onChange={(event) => updateDraftFilter("product", event.target.value)}
            className={`${filterStyle} mt-1 font-normal`}
          >
            <option value="">All products</option>
            {products.map((product) => (
              <option key={product.id} value={product.id}>
                {product.name} ({product.code})
              </option>
            ))}
          </select>
        </label>

        <label className="text-sm font-bold text-black">
          MStatus
          <select
            value={draftFilters.mStatus}
            onChange={(event) => updateDraftFilter("mStatus", event.target.value)}
            className={`${filterStyle} mt-1 font-normal`}
          >
            <option value="">All statuses</option>
            {PROCESS_STATUSES.map((status) => (
              <option key={status}>{status}</option>
            ))}
          </select>
        </label>

        <label className="text-sm font-bold text-black">
          Open / Closed
          <select
            value={draftFilters.openClosed}
            onChange={(event) => updateDraftFilter("openClosed", event.target.value)}
            className={`${filterStyle} mt-1 font-normal`}
          >
            <option value="">All records</option>
            <option>Open</option>
            <option>Closed</option>
          </select>
        </label>

        <button
          type="button"
          onClick={search}
          className="rounded-md bg-emerald-600 px-10 py-1.5 text-sm font-bold text-white hover:bg-emerald-700"
        >
          Search
        </button>

        <button
          type="button"
          onClick={clearFilters}
          className="rounded-md border border-gray-400 bg-white px-10 py-1.5 text-sm font-bold text-black hover:bg-gray-100"
        >
          Clear
        </button>
      </div>

      {/* Record actions for the selected row */}
      <div className="mb-3 flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => confirmCloseOrReopen("close")}
          disabled={!selected || selected.closed || saving}
          className={actionButtonStyle}
        >
          Close Item
        </button>
        <button
          type="button"
          onClick={() => confirmCloseOrReopen("reopen")}
          disabled={!selected || !selected.closed || saving}
          className={actionButtonStyle}
        >
          Reopen Item
        </button>
        <button
          type="button"
          onClick={() => router.push("/sales-history")}
          className={actionButtonStyle}
        >
          View Sales
        </button>
        <button
          type="button"
          onClick={openDetail}
          disabled={!selected || saving}
          className={actionButtonStyle}
        >
          View Proc Detail
        </button>
        <button
          type="button"
          onClick={openAdjust}
          disabled={!selected || selected.closed || saving}
          className={actionButtonStyle}
        >
          Adjust Bulk lbs
        </button>
      </div>

      {loadError && (
        <p role="alert" className="mb-3 rounded-md border border-red-300 bg-red-50 p-3 text-sm text-red-800">
          {loadError}
        </p>
      )}

      {!panel && actionError && (
        <p role="alert" className="mb-3 rounded-md border border-red-300 bg-red-50 p-3 text-sm text-red-800">
          {actionError}
        </p>
      )}

      {message && !panel && (
        <p role="status" className="mb-3 rounded-md border border-emerald-300 bg-emerald-50 p-3 text-sm text-emerald-900">
          {message}
        </p>
      )}

      {/* Proc detail form */}
      {panel === "detail" && selected && (
        <form
          onSubmit={saveDetail}
          noValidate
          className="mb-4 rounded-md border border-gray-300 bg-gray-50 p-4"
        >
          <h3 className="mb-1 font-bold text-black">
            Proc {selected.proc} · {selected.description}
          </h3>
          <p className="mb-3 text-xs text-gray-700">
            Bagged {selected.baggedLbs} lbs (from Bagging Data) · Adjustments{" "}
            {selected.adjustmentLbs} lbs · Bulk Inv {selected.bulkLbs} lbs
            {selected.closed && " · Closed. Reopen it to make changes."}
          </p>

          <fieldset disabled={selected.closed} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            <Field label="MStatus" htmlFor="mStatus" error={fieldErrors.mStatus}>
              <select
                id="mStatus"
                value={form.mStatus}
                onChange={(event) => updateField("mStatus", event.target.value)}
                className={inputStyle}
              >
                {PROCESS_STATUSES.map((status) => (
                  <option key={status}>{status}</option>
                ))}
              </select>
            </Field>

            <Field label="Product" htmlFor="productId" error={fieldErrors.productId}>
              <select
                id="productId"
                value={form.productId}
                onChange={(event) => updateField("productId", event.target.value)}
                className={inputStyle}
              >
                <option value="">No product</option>
                {products.map((product) => (
                  <option key={product.id} value={product.id}>
                    {product.name} ({product.code})
                  </option>
                ))}
              </select>
            </Field>

            {[
              ["procOutLbs", "Proc Out lbs"],
              ["rerunLbs", "Rerun lbs"],
              ["soldLbs", "Sold lbs"],
            ].map(([field, label]) => (
              <Field key={field} label={label} htmlFor={field} error={fieldErrors[field]}>
                <input
                  id={field}
                  type="number"
                  min="0"
                  step="1"
                  inputMode="numeric"
                  value={form[field]}
                  onChange={(event) => updateField(field, event.target.value)}
                  className={inputStyle}
                />
              </Field>
            ))}
          </fieldset>

          {actionError && (
            <p role="alert" className="mt-3 text-sm text-red-700">
              {actionError}
            </p>
          )}

          <div className="mt-4 flex flex-wrap gap-2">
            {!selected.closed && (
              <button
                type="submit"
                disabled={saving}
                className="rounded-md border border-emerald-700 bg-emerald-600 px-10 py-1.5 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
              >
                {saving ? "Saving..." : "Save"}
              </button>
            )}
            <button
              type="button"
              onClick={closePanel}
              className="rounded-md border border-gray-400 bg-white px-8 py-1.5 text-sm font-semibold text-green-950 hover:bg-emerald-50"
            >
              {selected.closed ? "Close" : "Cancel"}
            </button>
          </div>
        </form>
      )}

      {/* Adjust bulk lbs form */}
      {panel === "adjust" && selected && (
        <form
          onSubmit={saveAdjustment}
          noValidate
          className="mb-4 rounded-md border border-gray-300 bg-gray-50 p-4"
        >
          <h3 className="mb-1 font-bold text-black">Adjust Bulk lbs · Proc {selected.proc}</h3>
          <p className="mb-3 text-xs text-gray-700">
            Current bulk inventory: {selected.bulkLbs} lbs. Use a negative number to remove pounds.
          </p>

          <div className="grid gap-3 sm:grid-cols-[200px_1fr]">
            <Field label="Adjustment (lbs)" htmlFor="adjustmentLbs" error={fieldErrors.adjustmentLbs}>
              <input
                id="adjustmentLbs"
                type="number"
                step="1"
                value={form.adjustmentLbs}
                onChange={(event) => updateField("adjustmentLbs", event.target.value)}
                className={inputStyle}
              />
            </Field>

            <Field label="Reason" htmlFor="reason" error={fieldErrors.reason}>
              <input
                id="reason"
                type="text"
                maxLength={255}
                value={form.reason}
                onChange={(event) => updateField("reason", event.target.value)}
                placeholder="e.g. Recount after cleaning"
                className={inputStyle}
              />
            </Field>
          </div>

          {actionError && (
            <p role="alert" className="mt-3 text-sm text-red-700">
              {actionError}
            </p>
          )}

          <div className="mt-4 flex flex-wrap gap-2">
            <button
              type="submit"
              disabled={saving}
              className="rounded-md border border-emerald-700 bg-emerald-600 px-10 py-1.5 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
            >
              {saving ? "Saving..." : "Save adjustment"}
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

      {/* Proc inventory table */}
      <div className="overflow-x-auto border border-gray-400">
        <table className="w-full min-w-[820px] border-collapse text-left text-xs text-black">
          <thead>
            <tr className="bg-gray-100">
              {columns.map((column) => (
                <th
                  key={column.label}
                  className={`${cellStyle} border-b border-gray-400 py-1.5 text-left font-bold leading-tight`}
                >
                  {column.label}
                </th>
              ))}
              <th className={`${cellStyle} border-b border-gray-400 py-1.5 text-center font-bold`}>
                Closed
              </th>
            </tr>
          </thead>

          <tbody>
            {visibleRecords.map((row) => (
              <tr
                key={row.processId}
                onClick={() => {
                  setSelectedId(row.processId);
                  closePanel();
                  setMessage("");
                }}
                className={`cursor-pointer ${
                  selectedId === row.processId ? "bg-emerald-100" : "even:bg-gray-100 hover:bg-emerald-50"
                }`}
              >
                {columns.map((column) => (
                  <td key={column.label} className={`${cellStyle} ${column.align}`}>
                    {column.value(row)}
                  </td>
                ))}
                <td className={`${cellStyle} text-center`}>
                  <input
                    type="checkbox"
                    checked={row.closed}
                    readOnly
                    tabIndex={-1}
                    aria-label={row.closed ? "Closed" : "Open"}
                    className="pointer-events-none h-4 w-4 accent-emerald-600"
                  />
                </td>
              </tr>
            ))}

            {visibleRecords.length === 0 && (
              <tr>
                <td colSpan={columns.length + 1} className="px-3 py-8 text-center text-gray-500">
                  {loading ? "Loading proc inventory..." : "No matching processing records."}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Record count and page buttons */}
      <div className="mt-3 flex flex-wrap items-center justify-between gap-3 text-sm text-gray-700">
        <p>
          Showing {filteredRecords.length === 0 ? 0 : firstRow + 1}–
          {firstRow + visibleRecords.length} of {filteredRecords.length} records
        </p>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setPage(currentPage - 1)}
            disabled={currentPage === 1}
            className={pageButtonStyle}
          >
            <ArrowLeft size={14} />
            Previous
          </button>
          <span className="px-2">
            Page {currentPage} of {pageCount}
          </span>
          <button
            type="button"
            onClick={() => setPage(currentPage + 1)}
            disabled={currentPage === pageCount}
            className={pageButtonStyle}
          >
            Next
            <ArrowRight size={14} />
          </button>
        </div>
      </div>

      <p className="mt-3 text-xs text-gray-700">
        All weights are shown in lb. Select a row, then choose an action.
      </p>
      <p className="mt-1 text-xs text-gray-700">
        Bulk Inv lbs = Proc Out − Rerun − Sold − Bagged + Adj. Closing records any
        bulk left as the close error; a process with bags still in Bag Inventory
        can&apos;t be closed.
      </p>

      <ConfirmDialog dialog={dialog} onCancel={() => setDialog(null)} />
    </SidebarLayout>
  );
}
