
"use client";

import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";

export default function OrderDetailsClient() {
  const searchParams = useSearchParams();
  const orderId = searchParams.get("id");

  const [customers, setCustomers] = useState([]);
  const [selectedCustomer, setSelectedCustomer] = useState("");
  const [priceListName, setPriceListName] = useState("");
  const [saleItems, setSaleItems] = useState([]);
  const [loadingItems, setLoadingItems] = useState(false);
  const [optionsError, setOptionsError] = useState("");
  const [orderItems, setOrderItems] = useState([]);

  const [order, setOrder] = useState({
    order_date: new Date().toISOString().split("T")[0],
    po_number: "",
    order_type: "Regular",
    price_list_id: "",
    shipping_same_as_main: true,
    shipping_address: "",
    shipping_city: "",
    shipping_state: "",
    shipping_zip: "",
    shipping_cost: "0.00",
    shipping_taxable: false,
    discount_percent: "0",
    discount_amount: "0.00",
    tax_rate: "0",
    tax_amount: "0.00",
    subtotal: "0.00",
    total: "0.00",
    notes: "",
  });

  const [loading, setLoading] = useState(false);

  // Retrieve customers when the page loads.
  useEffect(() => {
    async function loadCustomers() {
      try {
        const response = await fetch(
          "/api/customers?status=Active&page=1&pageSize=100&sortField=name&sortDirection=asc"
        );

        if (!response.ok) {
          throw new Error("Unable to retrieve customers.");
        }

        const data = await response.json();
        setCustomers(data.customers || []);
      } catch (error) {
        console.error(error);
      }
    }

    loadCustomers();
  }, []);

  // Update order fields.
  function handleChange(event) {
    const { name, value, type, checked } = event.target;

    setOrder((current) => ({
      ...current,
      [name]: type === "checkbox" ? checked : value,
    }));
  }

  // Retrieve the selected customer's shipping information.
  
async function handleCustomerChange(event) {
  const customerId = event.target.value;

  setSelectedCustomer(customerId);
  setSaleItems([]);
  setPriceListName("");
  setOptionsError("");

  const customer = customers.find(
    (item) => String(item.id) === customerId
  );

  if (!customer) {
    setOrder((current) => ({
      ...current,
      price_list_id: "",
    }));
    return;
  }

  // Initialize shipping information from the customer.
  setOrder((current) => ({
    ...current,
    price_list_id: "",
    shipping_same_as_main: customer.shipping_same_as_main,
    shipping_address: customer.shipping_same_as_main
      ? customer.address
      : customer.shipping_address || "",
    shipping_city: customer.shipping_same_as_main
      ? customer.city
      : customer.shipping_city || "",
    shipping_state: customer.shipping_same_as_main
      ? customer.state
      : customer.shipping_state || "",
    shipping_zip: customer.shipping_same_as_main
      ? customer.zip
      : customer.shipping_zip || "",
  }));

  setLoadingItems(true);

  try {
    const response = await fetch(
      `/api/orders/options?customerId=${encodeURIComponent(customerId)}`
    );

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.error || "Unable to retrieve price list.");
    }

    setPriceListName(data.priceList.name);
    setSaleItems(data.items);

    setOrder((current) => ({
      ...current,
      price_list_id: String(data.priceList.id),
    }));
  } catch (error) {
    setOptionsError(error.message);
  } finally {
    setLoadingItems(false);
  }
}


  const selectedCustomerData = customers.find(
    (customer) => String(customer.id) === selectedCustomer
  );

  
function addOrderItem() {
  setOrderItems((current) => [
    ...current,
    {
      rowId: `${Date.now()}-${Math.random()}`,
      sale_item_id: "",
      item_type: "Product",
      description: "",
      quantity: "1",
      size_lbs: "",
      unit_price: "0.00",
      discount_percent: "0",
      discount_amount: "0.00",
      is_taxable: true,
    },
  ]);
}

function updateOrderItem(rowId, field, value) {
  setOrderItems((current) =>
    current.map((item) => {
      if (item.rowId !== rowId) return item;

      if (field === "sale_item_id") {
        const selectedItem = saleItems.find(
          (saleItem) => String(saleItem.id) === value
        );

        if (!selectedItem) {
          return {
            ...item,
            sale_item_id: "",
            description: "",
            unit_price: "0.00",
            item_type: "Product",
            is_taxable: true,
          };
        }

        return {
          ...item,
          sale_item_id: String(selectedItem.id),
          item_type: selectedItem.item_type,
          description: selectedItem.name,
          unit_price: selectedItem.unit_price,
          is_taxable: selectedItem.is_taxable,
        };
      }

      return {
        ...item,
        [field]: value,
      };
    })
  );
}

function removeOrderItem(rowId) {
  setOrderItems((current) =>
    current.filter((item) => item.rowId !== rowId)
  );
}

// Calculate each line total.
const calculatedItems = useMemo(() => {
  return orderItems.map((item) => {
    const quantity = Math.max(0, Number(item.quantity) || 0);
    const unitPrice = Math.max(0, Number(item.unit_price) || 0);
    const discountPercent = Math.min(
      100,
      Math.max(0, Number(item.discount_percent) || 0)
    );

    const gross = quantity * unitPrice;
    const discountAmount = gross * discountPercent / 100;
    const lineTotal = gross - discountAmount;

    return {
      ...item,
      gross,
      discountAmount,
      lineTotal,
    };
  });
}, [orderItems]);

// Calculate order subtotal.
const orderSubtotal = useMemo(() => {
  return calculatedItems.reduce(
    (total, item) => total + item.lineTotal,
    0
  );
}, [calculatedItems]);

const formatCurrency = (amount) =>
  new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
  }).format(amount);

  return (
    <div className="min-h-full bg-white px-6 py-6">

      {/* Page Heading */}
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-green-950">
          {orderId ? `Edit Order #${orderId}` : "New Order"}
        </h1>

        <p className="mt-1 text-sm text-gray-500">
          Enter customer information and order details.
        </p>
      </div>

      {/* Customer Information */}
      <section className="mb-6 rounded-lg border border-gray-200 p-5">

        <h2 className="mb-4 text-lg font-bold text-green-950">
          Customer Information
        </h2>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">

          <div>
            <label className="mb-1 block text-sm font-semibold">
              Customer *
            </label>

            <select
              value={selectedCustomer}
              onChange={handleCustomerChange}
              className="w-full rounded-md border border-gray-300 bg-white px-3 py-2"
            >
              <option value="">Select Customer</option>

              {customers.map((customer) => (
                <option key={customer.id} value={customer.id}>
                  {customer.customer_code} - {customer.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-sm font-semibold">
                Price List
                </label>
                
                <input
                type="text"
                value={priceListName}
                readOnly
                placeholder="Select a customer first"
                className="w-full rounded-md border border-gray-300
                bg-gray-100 px-3 py-2"
                />
                
                {loadingItems && (
                    <p className="mt-1 text-xs text-gray-500">
                        Loading customer pricing...
                        </p>
                    )}
                    
                    {optionsError && (
                        <p className="mt-1 text-sm text-red-600">
                            {optionsError}
                            </p>
                        )}
                </div>

        </div>

        {selectedCustomerData && (
          <div className="mt-5 rounded-md bg-gray-50 p-4 text-sm">

            <h3 className="mb-2 font-semibold text-green-950">
              Customer Details
            </h3>

            <p>{selectedCustomerData.name}</p>
            <p>{selectedCustomerData.address}</p>

            <p>
              {selectedCustomerData.city},{" "}
              {selectedCustomerData.state}{" "}
              {selectedCustomerData.zip}
            </p>

            <p>{selectedCustomerData.phone}</p>

          </div>
        )}

      </section>

      {/* Order Information */}
      <section className="mb-6 rounded-lg border border-gray-200 p-5">

        <h2 className="mb-4 text-lg font-bold text-green-950">
          Order Information
        </h2>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">

          <div>
            <label className="mb-1 block text-sm font-semibold">
              Order Date *
            </label>

            <input
              type="date"
              name="order_date"
              value={order.order_date}
              onChange={handleChange}
              className="w-full rounded-md border border-gray-300 px-3 py-2"
            />
          </div>

          <div>
            <label className="mb-1 block text-sm font-semibold">
              Purchase Order Number
            </label>

            <input
              type="text"
              name="po_number"
              value={order.po_number}
              onChange={handleChange}
              maxLength={50}
              placeholder="Enter PO number"
              className="w-full rounded-md border border-gray-300 px-3 py-2"
            />
          </div>

          <div>
            <label className="mb-1 block text-sm font-semibold">
              Order Type
            </label>

            <select
              name="order_type"
              value={order.order_type}
              onChange={handleChange}
              className="w-full rounded-md border border-gray-300 bg-white px-3 py-2"
            >
              <option value="Regular">Regular</option>
              <option value="NonInvoiced">Non-Invoiced</option>
            </select>
          </div>

        </div>

      </section>

      {/* Shipping Information */}
      <section className="mb-6 rounded-lg border border-gray-200 p-5">

        <h2 className="mb-4 text-lg font-bold text-green-950">
          Shipping Information
        </h2>

        <label className="mb-4 flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            name="shipping_same_as_main"
            checked={order.shipping_same_as_main}
            onChange={handleChange}
            className="h-4 w-4 accent-emerald-700"
          />

          Shipping address same as customer's main address
        </label>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">

          <div className="md:col-span-2">
            <label className="mb-1 block text-sm font-semibold">
              Shipping Address *
            </label>

            <input
              type="text"
              name="shipping_address"
              value={order.shipping_address}
              onChange={handleChange}
              disabled={order.shipping_same_as_main}
              className="w-full rounded-md border border-gray-300 px-3 py-2 disabled:bg-gray-100"
            />
          </div>

          <div>
            <label className="mb-1 block text-sm font-semibold">
              City *
            </label>

            <input
              type="text"
              name="shipping_city"
              value={order.shipping_city}
              onChange={handleChange}
              disabled={order.shipping_same_as_main}
              className="w-full rounded-md border border-gray-300 px-3 py-2 disabled:bg-gray-100"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">

            <div>
              <label className="mb-1 block text-sm font-semibold">
                State *
              </label>

              <input
                type="text"
                name="shipping_state"
                value={order.shipping_state}
                onChange={handleChange}
                maxLength={2}
                disabled={order.shipping_same_as_main}
                className="w-full rounded-md border border-gray-300 px-3 py-2 disabled:bg-gray-100"
              />
            </div>

            <div>
              <label className="mb-1 block text-sm font-semibold">
                ZIP *
              </label>

              <input
                type="text"
                name="shipping_zip"
                value={order.shipping_zip}
                onChange={handleChange}
                maxLength={10}
                disabled={order.shipping_same_as_main}
                className="w-full rounded-md border border-gray-300 px-3 py-2 disabled:bg-gray-100"
              />
            </div>

          </div>

        </div>

      </section>


{/* Order Items */}
<section className="mb-6 rounded-lg border border-gray-200 p-5">

  <div className="mb-5 flex flex-wrap items-center justify-between gap-3">

    <div>
      <h2 className="text-lg font-bold text-green-950">
        Order Items
      </h2>

      <p className="mt-1 text-sm text-gray-500">
        Add products and enter quantities and pricing.
      </p>
    </div>

    <button
      type="button"
      onClick={addOrderItem}
      disabled={!selectedCustomer || !saleItems.length}
      className="rounded-md bg-emerald-700 px-4 py-2
        text-sm font-semibold text-white
        hover:bg-emerald-600 disabled:cursor-not-allowed
        disabled:opacity-50"
    >
      + Add Item
    </button>

  </div>

  {!selectedCustomer && (
    <div className="rounded-md bg-gray-50 px-4 py-8
      text-center text-sm text-gray-500">
      Select a customer before adding order items.
    </div>
  )}

  {selectedCustomer && loadingItems && (
    <div className="rounded-md bg-gray-50 px-4 py-8
      text-center text-sm text-gray-500">
      Loading available products and prices...
    </div>
  )}

  {selectedCustomer && !loadingItems && !saleItems.length && (
    <div className="rounded-md bg-gray-50 px-4 py-8
      text-center text-sm text-gray-500">
      No priced sale items are available for this price list.
    </div>
  )}

  {orderItems.length > 0 && (
    <div className="overflow-x-auto">

      <table className="w-full min-w-[1050px]
        border-collapse text-left text-sm">

        <thead className="bg-gray-100 text-gray-800">

          <tr>
            <th className="px-3 py-3">Item</th>
            <th className="px-3 py-3">Description</th>
            <th className="px-3 py-3">Size (lbs)</th>
            <th className="px-3 py-3">Quantity</th>
            <th className="px-3 py-3">Unit Price</th>
            <th className="px-3 py-3">Discount %</th>
            <th className="px-3 py-3">Taxable</th>
            <th className="px-3 py-3 text-right">Line Total</th>
            <th className="px-3 py-3 text-center">Action</th>
          </tr>

        </thead>

        <tbody>

          {calculatedItems.map((item) => (

            <tr
              key={item.rowId}
              className="border-b border-gray-200"
            >

              {/* Sale Item */}
              <td className="px-3 py-3">

                <select
                  value={item.sale_item_id}
                  onChange={(event) =>
                    updateOrderItem(
                      item.rowId,
                      "sale_item_id",
                      event.target.value
                    )
                  }
                  className="w-44 rounded-md border
                    border-gray-300 bg-white px-2 py-2"
                >

                  <option value="">Select Item</option>

                  {saleItems.map((saleItem) => (
                    <option
                      key={saleItem.id}
                      value={saleItem.id}
                    >
                      {saleItem.item_code} - {saleItem.name}
                    </option>
                  ))}

                </select>

              </td>

              {/* Description */}
              <td className="px-3 py-3">

                <input
                  type="text"
                  value={item.description}
                  onChange={(event) =>
                    updateOrderItem(
                      item.rowId,
                      "description",
                      event.target.value
                    )
                  }
                  maxLength={255}
                  className="w-44 rounded-md border
                    border-gray-300 px-2 py-2"
                />

              </td>

              {/* Size */}
              <td className="px-3 py-3">

                <input
                  type="number"
                  min="0"
                  step="1"
                  value={item.size_lbs}
                  onChange={(event) =>
                    updateOrderItem(
                      item.rowId,
                      "size_lbs",
                      event.target.value
                    )
                  }
                  className="w-20 rounded-md border
                    border-gray-300 px-2 py-2"
                />

              </td>

              {/* Quantity */}
              <td className="px-3 py-3">

                <input
                  type="number"
                  min="0.001"
                  step="0.001"
                  value={item.quantity}
                  onChange={(event) =>
                    updateOrderItem(
                      item.rowId,
                      "quantity",
                      event.target.value
                    )
                  }
                  className="w-24 rounded-md border
                    border-gray-300 px-2 py-2"
                />

              </td>

              {/* Unit Price */}
              <td className="px-3 py-3">

                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={item.unit_price}
                  onChange={(event) =>
                    updateOrderItem(
                      item.rowId,
                      "unit_price",
                      event.target.value
                    )
                  }
                  className="w-24 rounded-md border
                    border-gray-300 px-2 py-2"
                />

              </td>

              {/* Discount */}
              <td className="px-3 py-3">

                <input
                  type="number"
                  min="0"
                  max="100"
                  step="0.01"
                  value={item.discount_percent}
                  onChange={(event) =>
                    updateOrderItem(
                      item.rowId,
                      "discount_percent",
                      event.target.value
                    )
                  }
                  className="w-20 rounded-md border
                    border-gray-300 px-2 py-2"
                />

              </td>

              {/* Taxable */}
              <td className="px-3 py-3 text-center">

                <input
                  type="checkbox"
                  checked={item.is_taxable}
                  onChange={(event) =>
                    updateOrderItem(
                      item.rowId,
                      "is_taxable",
                      event.target.checked
                    )
                  }
                  className="h-4 w-4 accent-emerald-700"
                />

              </td>

              {/* Line Total */}
              <td className="whitespace-nowrap px-3 py-3
                text-right font-semibold">

                {formatCurrency(item.lineTotal)}

                {item.discount_percent > 0 && (
                  <div className="text-xs font-normal text-gray-500">
                    Discount: {formatCurrency(item.discountAmount)}
                  </div>
                )}

              </td>

              {/* Remove */}
              <td className="px-3 py-3 text-center">

                <button
                  type="button"
                  onClick={() => removeOrderItem(item.rowId)}
                  className="rounded px-2 py-1
                    font-semibold text-red-600
                    hover:bg-red-50"
                  aria-label="Remove order item"
                >
                  ✕
                </button>

              </td>

            </tr>

          ))}

        </tbody>

      </table>

    </div>
  )}

  {/* Order Items Subtotal */}
  <div className="mt-5 flex justify-end border-t
    border-gray-200 pt-4">

    <div className="w-full max-w-xs">

      <div className="flex justify-between
        text-sm font-semibold">

        <span>Items Subtotal</span>

        <span className="text-green-950">
          {formatCurrency(orderSubtotal)}
        </span>

      </div>

    </div>

  </div>

</section>

<div className="flex justify-between">
  <span>Subtotal</span>
  <span>{formatCurrency(orderSubtotal)}</span>
</div>
    </div>
  );
}
