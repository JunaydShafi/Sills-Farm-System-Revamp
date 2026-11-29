
"use client";

import { useCallback, useEffect, useState } from "react";
import { ChartColumnIncreasing, ArrowUpDown, Search, RotateCcw } from "lucide-react";
import FormWindow, { ExitButton, styles } from "@/app/FormWindow";
import { apiRequest } from "@/lib/apiClient";

// Historical Sales (SFBMSR-162): order lines from PostgreSQL through
// /api/sales-history, filtered on the server so totals cover every match.

const columns = [
  { key: "orderDate", label: "Order Date" },
  { key: "orderNo", label: "Order #" },
  { key: "type", label: "Type" },
  { key: "description", label: "Description" },
  { key: "proc", label: "Proc" },
  { key: "customer", label: "Customer" },
  { key: "factor", label: "Factor" },
  { key: "quantity", label: "Quantity", number: true },
  { key: "lbs", label: "Lbs", number: true },
  { key: "price", label: "Price", money: true },
  { key: "total", label: "Total", money: true },
];

const emptyFilters = { from: "", to: "", customer: "", product: "" };

const notAvailable = "—";

function display(value) {
  return value === null || value === undefined || value === "" ? notAvailable : value;
}

function amount(value, decimals) {
  if (value === null || value === undefined) {
    return notAvailable;
  }
  return value.toLocaleString("en-US", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals === 0 ? 3 : decimals,
  });
}

function cell(column, value) {
  if (column.money) return amount(value, 2);
  if (column.number) return amount(value, 0);
  return display(value);
}

function queryString(filters) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(filters)) {
    if (value) params.set(key, value);
  }
  const query = params.toString();
  return query ? `?${query}` : "";
}

export default function HistoricalSalesPage() {
  // Newest sales first; click a column heading to sort by it, again to reverse
  const [sort, setSort] = useState({ key: "orderDate", ascending: false });
  const [filters, setFilters] = useState(emptyFilters);
  const [result, setResult] = useState(null);
  const [options, setOptions] = useState({ customers: [], products: [] });
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState("");

  const load = useCallback(async (applied) => {
    setLoading(true);
    setMessage("");

    const { ok, data } = await apiRequest(`/api/sales-history${queryString(applied)}`);
    setLoading(false);

    if (!ok) {
      setMessage(data.error ?? "Unable to load sales history.");
      return;
    }

    setResult(data);
    setOptions(data.options);
  }, []);

  // Load every sale when the page opens
  useEffect(() => {
    let cancelled = false;

    (async () => {
      const { ok, data } = await apiRequest("/api/sales-history");
      if (cancelled) return;

      setLoading(false);
      if (!ok) {
        setMessage(data.error ?? "Unable to load sales history.");
        return;
      }
      setResult(data);
      setOptions(data.options);
    })();

    return () => {
      cancelled = true;
    };
  }, []);

  function updateFilter(key, value) {
    setFilters((previous) => ({ ...previous, [key]: value }));
  }

  function handleShow(event) {
    event.preventDefault();

    if (filters.from && filters.to && filters.to < filters.from) {
      setMessage("End date cannot be before begin date.");
      return;
    }

    load(filters);
  }

  function handleClear() {
    setFilters(emptyFilters);
    load(emptyFilters);
  }

  function toggleSort(key) {
    setSort((previous) => ({
      key,
      ascending: previous.key === key ? !previous.ascending : true,
    }));
  }

  const sales = result?.sales ?? [];
  const totals = result?.totals ?? { count: 0, quantity: 0, lbs: 0, total: 0 };

  const rows = [...sales].sort((a, b) => {
    const first = a[sort.key];
    const second = b[sort.key];

    // Empty values always sort last
    if (first === null && second === null) return 0;
    if (first === null) return 1;
    if (second === null) return -1;

    const order =
      typeof first === "number"
        ? first - second
        : String(first).localeCompare(String(second));
    return sort.ascending ? order : -order;
  });

  const filtered = Object.values(filters).some(Boolean);

  let emptyText = "No sales have been recorded yet.";
  if (loading) emptyText = "Loading sales history…";
  else if (message && !result) emptyText = message;
  else if (filtered) emptyText = "No sales match these filters.";

  return (
    <FormWindow
      showPrototypeNote={false}
      title="Historical Sales"
      icon={ChartColumnIncreasing}
      message={result ? message : ""}
      messageTone="error"
      footer={
        <div className="ml-auto">
          <ExitButton />
        </div>
      }
    >
      {/* Filter bar */}
      <form
        onSubmit={handleShow}
        className="mb-4 flex flex-wrap items-end gap-3 rounded-md bg-emerald-600 p-3"
      >
        <div className="w-36">
          <label htmlFor="hs-from" className={styles.filterLabel}>
            Begin Date
          </label>
          <input
            id="hs-from"
            type="date"
            value={filters.from}
            onChange={(event) => updateFilter("from", event.target.value)}
            className={styles.input}
          />
        </div>

        <div className="w-36">
          <label htmlFor="hs-to" className={styles.filterLabel}>
            End Date
          </label>
          <input
            id="hs-to"
            type="date"
            value={filters.to}
            onChange={(event) => updateFilter("to", event.target.value)}
            className={styles.input}
          />
        </div>

        <div className="min-w-[180px] flex-1">
          <label htmlFor="hs-customer" className={styles.filterLabel}>
            Customer
          </label>
          <select
            id="hs-customer"
            value={filters.customer}
            onChange={(event) => updateFilter("customer", event.target.value)}
            className={styles.input}
          >
            <option value="">All customers</option>
            {options.customers.map((customer) => (
              <option key={customer.id} value={customer.id}>
                {customer.name}
              </option>
            ))}
          </select>
        </div>

        <div className="min-w-[180px] flex-1">
          <label htmlFor="hs-product" className={styles.filterLabel}>
            Product
          </label>
          <select
            id="hs-product"
            value={filters.product}
            onChange={(event) => updateFilter("product", event.target.value)}
            className={styles.input}
          >
            <option value="">All products</option>
            {options.products.map((product) => (
              <option key={product} value={product}>
                {product}
              </option>
            ))}
          </select>
        </div>

        <div className="ml-auto flex gap-2">
          <button type="button" onClick={handleClear} className={styles.secondaryButton}>
            <RotateCcw size={16} />
            CLEAR
          </button>
          <button type="submit" disabled={loading} className={styles.secondaryButton}>
            <Search size={18} />
            SHOW
          </button>
        </div>
      </form>

      <div className="max-h-[400px] overflow-auto rounded-md border border-gray-500 bg-white">
        <table className="w-full min-w-[960px] border-collapse">
          <thead>
            <tr>
              {columns.map((column) => (
                <th key={column.key} className={styles.tableHeading}>
                  <button
                    type="button"
                    onClick={() => toggleSort(column.key)}
                    className="inline-flex items-center gap-1 hover:text-emerald-700"
                  >
                    {column.label}
                    <ArrowUpDown
                      size={12}
                      className={sort.key === column.key ? "text-emerald-700" : "text-gray-400"}
                    />
                  </button>
                </th>
              ))}
            </tr>
          </thead>

          <tbody>
            {rows.map((row) => (
              <tr key={row.id} className="hover:bg-gray-50">
                {columns.map((column) => (
                  <td
                    key={column.key}
                    className={`${styles.tableCell} ${column.money || column.number ? "text-right" : ""}`}
                  >
                    {cell(column, row[column.key])}
                  </td>
                ))}
              </tr>
            ))}

            {rows.length === 0 && (
              <tr>
                <td colSpan={columns.length} className="px-3 py-10 text-center text-sm text-gray-500">
                  {emptyText}
                </td>
              </tr>
            )}
          </tbody>

          <tfoot>
            <tr className="sticky bottom-0 bg-gray-100 font-bold">
              <td className={styles.tableCell} colSpan={7}>
                Totals ({totals.count} {totals.count === 1 ? "line" : "lines"})
              </td>
              <td className={`${styles.tableCell} text-right`} data-testid="total-quantity">
                {amount(totals.quantity, 0)}
              </td>
              <td className={`${styles.tableCell} text-right`} data-testid="total-lbs">
                {amount(totals.lbs, 0)}
              </td>
              <td className={styles.tableCell} />
              <td className={`${styles.tableCell} text-right`} data-testid="total-amount">
                {amount(totals.total, 2)}
              </td>
            </tr>
          </tfoot>
        </table>
      </div>

      <p className="mt-2 text-xs text-gray-600">
        {result?.truncated
          ? `Showing the newest ${sales.length} of ${totals.count} lines. Totals include all of them; narrow the filters to see the rest. `
          : ""}
        Cancelled orders are not included. Proc fills in once orders record the processing run.
      </p>
    </FormWindow>
  );
}
