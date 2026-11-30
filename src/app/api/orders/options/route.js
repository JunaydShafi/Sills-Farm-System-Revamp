
import { NextResponse } from "next/server";
import { prisma } from "../../../../lib/prisma";
import { getSessionUserId } from "../../../../lib/session";

export const runtime = "nodejs";

export async function GET(request) {
  try {
    // Require an authenticated user.
    const userId = await getSessionUserId();

    if (!userId) {
      return NextResponse.json(
        { error: "Authentication required." },
        { status: 401 }
      );
    }

    // Verify account status and permissions.
    const user = await prisma.users.findUnique({
      where: { id: userId },
      select: { role: true, status: true },
    });

    if (!user || user.status !== "Active") {
      return NextResponse.json(
        { error: "Account is not active." },
        { status: 403 }
      );
    }

    if (!["Administrator", "Employee"].includes(user.role)) {
      return NextResponse.json(
        { error: "You do not have permission to access order options." },
        { status: 403 }
      );
    }

    const { searchParams } = new URL(request.url);
    const customerIdValue = searchParams.get("customerId");

    if (!customerIdValue || !/^[1-9]\d*$/.test(customerIdValue)) {
      return NextResponse.json(
        { error: "A valid customer ID is required." },
        { status: 400 }
      );
    }

    const customerId = Number(customerIdValue);

    if (!Number.isSafeInteger(customerId)) {
      return NextResponse.json(
        { error: "Invalid customer ID." },
        { status: 400 }
      );
    }

    // Retrieve the customer and assigned price list.
    const customer = await prisma.customers.findUnique({
      where: { id: customerId },
      select: {
        id: true,
        name: true,
        price_list_id: true,
        price_lists: {
          select: {
            id: true,
            name: true,
            is_default: true,
          },
        },
      },
    });

    if (!customer || !await prisma.customers.count({
      where: { id: customerId, status: "Active" },
    })) {
      return NextResponse.json(
        { error: "Active customer not found." },
        { status: 404 }
      );
    }

    // Use the customer's price list when assigned.
    // Otherwise, retrieve the system default price list.
    let priceList = customer.price_lists;

    if (!priceList) {
      priceList = await prisma.price_lists.findFirst({
        where: { is_default: true },
        select: {
          id: true,
          name: true,
          is_default: true,
        },
      });
    }

    if (!priceList) {
      return NextResponse.json(
        {
          error: "No price list is assigned to this customer and no default price list exists.",
          code: "PRICE_LIST_NOT_FOUND",
        },
        { status: 409 }
      );
    }

    // Retrieve sale items that have prices in the selected list.
    const saleItems = await prisma.sale_items.findMany({
      where: {
        price_list_items: {
          some: {
            price_list_id: priceList.id,
          },
        },
      },
      select: {
        id: true,
        item_code: true,
        item_type: true,
        name: true,
        is_taxable: true,
        price_list_items: {
          where: {
            price_list_id: priceList.id,
          },
          select: {
            unit_price: true,
          },
        },
      },
      orderBy: {
        name: "asc",
      },
    });

    const items = saleItems.map((item) => ({
      id: item.id,
      item_code: item.item_code,
      item_type: item.item_type,
      name: item.name,
      is_taxable: item.is_taxable,
      unit_price: item.price_list_items[0].unit_price.toString(),
    }));

    return NextResponse.json(
      {
        customer: {
          id: customer.id,
          name: customer.name,
        },
        priceList: {
          id: priceList.id,
          name: priceList.name,
          is_default: priceList.is_default,
        },
        items,
      },
      {
        status: 200,
        headers: {
          "Cache-Control": "private, no-store",
        },
      }
    );
  } catch (error) {
    console.error("Order options retrieval failed:", error);

    return NextResponse.json(
      { error: "Unable to retrieve order options." },
      { status: 500 }
    );
  }
}
