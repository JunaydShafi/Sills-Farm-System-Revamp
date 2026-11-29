import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { databaseErrorResponse, isDateString, requireActiveUser } from "@/lib/apiAuth";

export const runtime = "nodejs";

// Most rows sent back at once. Totals always cover every matching sale.
const MAX_ROWS = 1000;

const number = (value) => (value === null || value === undefined ? null : Number(value.toString()));
const dateString = (value) => (value ? value.toISOString().slice(0, 10) : "");

// Historical Sales (SFBMSR-162): one row per order line, newest first.
// Reads the orders, order_items and customers tables with parameterized SQL
// (the same approach as /api/customer-products). Cancelled orders are left out.
//
// Optional filters: ?from=YYYY-MM-DD&to=YYYY-MM-DD&customer=<customer id>&product=<description>
export async function GET(request) {
  try {
    const auth = await requireActiveUser();
    if (auth.response) return auth.response;

    const { searchParams } = new URL(request.url);
    const from = (searchParams.get("from") || "").trim() || null;
    const to = (searchParams.get("to") || "").trim() || null;
    const customerValue = (searchParams.get("customer") || "").trim();
    const product = (searchParams.get("product") || "").trim() || null;

    if ((from && !isDateString(from)) || (to && !isDateString(to))) {
      return NextResponse.json({ error: "Dates must be valid and use YYYY-MM-DD." }, { status: 400 });
    }

    if (from && to && to < from) {
      return NextResponse.json({ error: "End date cannot be before begin date." }, { status: 400 });
    }

    if (customerValue && !/^[1-9]\d{0,9}$/.test(customerValue)) {
      return NextResponse.json({ error: "Invalid customer." }, { status: 400 });
    }

    const customer = customerValue ? Number(customerValue) : null;

    if ((customer !== null && customer > 2147483647) || (product && product.length > 255)) {
      return NextResponse.json({ error: "Invalid filter." }, { status: 400 });
    }

    // The same WHERE clause is used for the rows and the totals
    const [rows, totals, customerRows, productRows] = await prisma.$transaction([
      prisma.$queryRaw`
        SELECT
          oi.id,
          o.id AS order_id,
          o.order_date,
          oi.item_type::text AS item_type,
          oi.description,
          c.name AS customer,
          oi.size_lbs,
          oi.quantity,
          oi.quantity * oi.size_lbs AS lbs,
          oi.unit_price,
          oi.line_total
        FROM public.order_items AS oi
        INNER JOIN public.orders AS o ON o.id = oi.order_id
        INNER JOIN public.customers AS c ON c.id = o.customer_id
        WHERE o.status::text <> 'Cancelled'
          AND (${from}::date IS NULL OR o.order_date >= ${from}::date)
          AND (${to}::date IS NULL OR o.order_date <= ${to}::date)
          AND (${customer}::integer IS NULL OR o.customer_id = ${customer})
          AND (${product}::text IS NULL OR oi.description = ${product})
        ORDER BY o.order_date DESC, o.id DESC, oi.id
        LIMIT ${MAX_ROWS}
      `,
      prisma.$queryRaw`
        SELECT
          COUNT(*)::integer AS count,
          COALESCE(SUM(oi.quantity), 0) AS quantity,
          COALESCE(SUM(oi.quantity * oi.size_lbs), 0) AS lbs,
          COALESCE(SUM(oi.line_total), 0) AS total
        FROM public.order_items AS oi
        INNER JOIN public.orders AS o ON o.id = oi.order_id
        INNER JOIN public.customers AS c ON c.id = o.customer_id
        WHERE o.status::text <> 'Cancelled'
          AND (${from}::date IS NULL OR o.order_date >= ${from}::date)
          AND (${to}::date IS NULL OR o.order_date <= ${to}::date)
          AND (${customer}::integer IS NULL OR o.customer_id = ${customer})
          AND (${product}::text IS NULL OR oi.description = ${product})
      `,
      // Dropdown choices: every customer and product that appears in a sale
      prisma.$queryRaw`
        SELECT DISTINCT c.id, c.name
        FROM public.customers AS c
        INNER JOIN public.orders AS o ON o.customer_id = c.id
        WHERE o.status::text <> 'Cancelled'
        ORDER BY c.name, c.id
      `,
      prisma.$queryRaw`
        SELECT DISTINCT oi.description
        FROM public.order_items AS oi
        INNER JOIN public.orders AS o ON o.id = oi.order_id
        WHERE o.status::text <> 'Cancelled'
        ORDER BY oi.description
      `,
    ]);

    const summary = totals[0] ?? { count: 0, quantity: 0, lbs: 0, total: 0 };

    return NextResponse.json(
      {
        sales: rows.map((row) => ({
          id: row.id,
          orderDate: dateString(row.order_date),
          orderNo: row.order_id,
          type: row.item_type,
          description: row.description,
          // Orders don't record a processing run yet
          proc: null,
          customer: row.customer,
          factor: row.size_lbs,
          quantity: number(row.quantity),
          lbs: number(row.lbs),
          price: number(row.unit_price),
          total: number(row.line_total),
        })),
        totals: {
          count: summary.count,
          quantity: number(summary.quantity),
          lbs: number(summary.lbs),
          total: number(summary.total),
        },
        truncated: summary.count > rows.length,
        options: {
          customers: customerRows.map((row) => ({ id: row.id, name: row.name })),
          products: productRows.map((row) => row.description),
        },
      },
      { headers: { "Cache-Control": "private, no-store" } },
    );
  } catch (error) {
    return databaseErrorResponse(error, "Sales history");
  }
}
