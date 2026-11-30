"use client";

import { useState, useEffect } from "react";
import { Banknote, ArrowDown } from "lucide-react";
import FarmLayout from "../../FarmLayout";


const billColumns = [
    { key: "select", label: "P"},
    { key: "vendorName", label: "Vendor" },
    { key: "invoiceNum", label: "Invoice #" },
    { key: "dueDate", label: "Due Date" },
    { key: "descrpition", label: "Description" },
    { key: "amountOwed", label: "Amount" }
];

function formatCurrency(value) {
    return new Intl.NumberFormat("en-US", {
        style: "currency",
        currency: "USD",
    }).format(Number(value))
};

export default function PayBillsPage() {
    const [message, setMessage] = useState("");
    const [bills, setBills] = useState([]);
    const [selectedBills, setSelectedBills] = useState([]);

    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState("");

    const [paymentMethod, setPaymentMethod] = useState("Check");
    const [paymentDate, setPaymentDate] = useState("");

    useEffect(() => {
        async function fetchBills() {
            try {
                setLoading(true);
                setError("");

                const response = await fetch("/api/pay-bills", {
                    cache: "no-store",
                });

                const data = await response.json();

                if (!response.ok) {
                    throw new Error(
                        data.error || "Unable to retrieve bills."
                    );
                }

                setBills(data.bills);

            } catch (error) {
                setError(error.message);
            } finally {
                setLoading(false);
            }
        }

        fetchBills();
    }, []);

    function toggleBill(billId) {
        setSelectedBills((previous) =>
            previous.includes(billId)
                ? previous.filter((id) => id !== billId)
                : [...previous, billId]
        );
    }

    function toggleAllBills() {
        if (selectedBills.length === bills.length) {
            setSelectedBills([]);
        } else {
            setSelectedBills(
                bills.map((bill) => bill.id)
            );
        }
    }

    const totalPayment = bills
        .filter((bill) => selectedBills.includes(bill.id))
        .reduce(
            (total, bill) =>
                total + Math.round(
                    Number(bill.remainingBalance) * 100
                ),
            0
        ) / 100;

    async function handleSubmit(event) {
        event.preventDefault();

        if (saving || selectedBills.length === 0) return;

        setMessage("");

        if (!paymentDate) {
            setMessage("Please select a payment date.");
            return;
        }

        const confirmed = window.confirm(
            `Record payment for ${selectedBills.length} bill(s) ` +
            `totaling ${formatCurrency(totalPayment)}?`
        );

        if (!confirmed) return;

        setSaving(true);

        try {
            const response = await fetch("/api/pay-bills", {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                },
                credentials: "same-origin",
                body: JSON.stringify({
                    billIds: selectedBills,
                    paymentDate: paymentDate,
                    paymentMethod: paymentMethod,
                }),
            });

            const result = await response.json();

            if (!response.ok) {
                throw new Error(
                    result.error || "Unable to record payments."
                );
            }

            // Remove fully paid bills from the displayed table.
            setBills((previousBills) =>
                previousBills.filter(
                    (bill) =>
                        !result.paidBillIds.includes(bill.id)
                )
            );

            setSelectedBills([]);

            setMessage("Payments recorded successfully!");

        } catch (error) {
            setMessage(error.message);
        } finally {
            setSaving(false);
        }
    }

    return (
        <FarmLayout>
            <div className="mx-auto max-w-6xl">
                <div className="mb-3 flex flex-wrap items-center justify-between gap-4">
                    <h2 className="text-4xl font-bold text-black">
                        PayBills <Banknote size={24}></Banknote>
                    </h2>
                    {/* PayBills table */}
                    <div className="overflow-x-auto">
                        <table className="w-full border-collapse border border-gray-500 text-left text-sm text-black">
                            <thead className="bg-gray-100">
                                <tr>
                                    {[
                                    "P",
                                    "Vendor Name",
                                    "Invoice #",
                                    "Due Date",
                                    "Description",
                                    "Amount"
                                    ].map((column) => (
                                    <th
                                        key={column}
                                        className="border border-gray-500 px-3 py-4 font-bold"
                                    >
                                        <div className="flex items-center justify-between gap-2">
                                        {column}
                                        {(column === "Vendor Name" ||
                                            column === "Invoice #") && (
                                            <ArrowDown size={14} />
                                        )}
                                        </div>
                                    </th>
                                    ))}
                                </tr>
                            </thead>
                            <tbody>
                                {loading ? (
                                    <tr>
                                        <td colSpan={6} className="p-4 text-center">
                                            Loading bills...
                                        </td>
                                    </tr>
                                ) : error ? (
                                    <tr>
                                        <td
                                            colSpan={6}
                                            className="p-4 text-center text-red-700"
                                        >
                                            {error}
                                        </td>
                                    </tr>
                                ) : bills.length === 0 ? (
                                    <tr>
                                        <td colSpan={6} className="p-4 text-center">
                                            No bills found.
                                        </td>
                                    </tr>
                                ) : (
                                    bills.map((bill) => (
                                        <tr
                                            key={bill.id}
                                            className="bg-white hover:bg-gray-100"
                                        >
                                            {/* Payment Checkbox */}
                                            <td className="border border-gray-500 px-3 py-4">
                                                <input
                                                    type="checkbox"
                                                    checked={selectedBills.includes(bill.id)}
                                                    onChange={() => toggleBill(bill.id)}
                                                    aria-label={`Select invoice ${bill.invoiceNum}`}
                                                    className="h-4 w-4 cursor-pointer"
                                                />
                                            </td>

                                            {/* Vendor Name */}
                                            <td className="border border-gray-500 px-3 py-4">
                                                {bill.vendorName}
                                            </td>

                                            {/* Invoice Number */}
                                            <td className="border border-gray-500 px-3 py-4">
                                                {bill.invoiceNum}
                                            </td>

                                            {/* Due Date */}
                                            <td className="border border-gray-500 px-3 py-4">
                                                {bill.dueDate?.split("T")[0]}
                                            </td>

                                            {/* Description */}
                                            <td className="border border-gray-500 px-3 py-4">
                                                {bill.description}
                                            </td>

                                            {/* Amount Owed */}
                                            <td className="border border-gray-500 px-3 py-4">
                                                {formatCurrency(bill.remainingBalance)}
                                            </td>
                                        </tr>
                                    ))
                                )}
                            </tbody>
                        </table>
                    </div>

                    {/* Payment Information */}
                    <div className="mt-6 grid w-full grid-cols-1
                                    gap-4 text-black md:grid-cols-2">

                        <div>
                            <label
                                htmlFor="paymentDate"
                                className="mb-2 block font-bold"
                            >
                                Payment Date
                            </label>

                            <input
                                id="paymentDate"
                                type="date"
                                value={paymentDate}
                                onChange={(event) =>
                                    setPaymentDate(event.target.value)
                                }
                                disabled={saving}
                                className="w-full rounded-md border
                                        border-gray-500 bg-white p-2"
                                required
                            />
                        </div>

                        <div>
                            <label
                                htmlFor="paymentMethod"
                                className="mb-2 block font-bold"
                            >
                                Payment Method
                            </label>

                            <select
                                id="paymentMethod"
                                value={paymentMethod}
                                onChange={(event) =>
                                    setPaymentMethod(event.target.value)
                                }
                                disabled={saving}
                                className="w-full rounded-md border
                                        border-gray-500 bg-white p-2"
                            >
                                <option value="Check">Check</option>
                                <option value="Cash">Cash</option>
                                <option value="ACH">ACH</option>
                                <option value="Credit Card">
                                    Credit Card
                                </option>
                            </select>
                        </div>
                    </div>

                    {/* Payment Summary */}
                    <div className="mt-6 flex w-full flex-wrap
                                    items-center justify-between gap-4
                                    border-t border-gray-500 pt-4">

                        <div className="text-black">
                            <p className="font-bold">
                                Bills Selected: {selectedBills.length}
                            </p>

                            <p className="text-xl font-bold">
                                Total Payment: {formatCurrency(totalPayment)}
                            </p>
                        </div>

                        <div className="flex gap-3">
                            <button
                                type="button"
                                onClick={() => setSelectedBills([])}
                                disabled={saving}
                                className="rounded-md bg-gray-300
                                        px-4 py-2 font-bold text-black"
                            >
                                Clear Selection
                            </button>

                            <button
                                type="button"
                                onClick={handleSubmit}
                                disabled={
                                    selectedBills.length === 0 ||
                                    !paymentDate ||
                                    loading ||
                                    saving
                                }
                                className="rounded-md bg-green-700
                                        px-4 py-2 font-bold text-white
                                        hover:bg-green-800
                                        disabled:opacity-50"
                            >
                                {saving ? "Processing..." : "Pay Selected Bills"}
                            </button>
                        </div>
                    </div>

                    {message && (
                        <p className="mt-3 w-full text-black">
                            {message}
                        </p>
                    )}

                    {/* Temporary pagination display */}
                    <div className="mt-6 flex flex-wrap items-center justify-between gap-4 text-sm text-black">

                        <div className="flex items-center gap-4">
                            <span className="rounded-md bg-gray-800 px-3 py-2 text-white">
                            1
                            </span>
                            <span>2</span>
                            <span>3</span>
                            <span>...</span>
                            <span>19</span>
                            <span>20</span>
                            <span className="rounded-md bg-gray-300 px-3 py-2">
                                Next →
                            </span>
                        </div>
                    </div>
                </div>
            </div>
        </FarmLayout>
    );
}