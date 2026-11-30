import { NextResponse } from "next/server";
import { prisma } from "../../../lib/prisma";
import { getSessionUserId } from "../../../lib/session";

export const runtime = "nodejs";

const allowedRoles = ["Administrator", "Employee"];

async function getAuthorizedUser() {
    const userId = await getSessionUserId();

    if (!userId) {
        return {
            response: NextResponse.json(
                { error: "Authentication required." },
                { status: 401 }
            ),
        };
    }

    const user = await prisma.users.findUnique({
        where: { id: userId },
        select: {
            role: true,
            status: true,
        },
    });

    if (
        !user ||
        user.status !== "Active" ||
        !allowedRoles.includes(user.role)
    ) {
        return {
            response: NextResponse.json(
                { error: "Permission denied." },
                { status: 403 }
            ),
        };
    }

    return { userId };
}

function getRemainingBalance(bill) {
    return bill.payments.reduce(
        (balance, payment) =>
            balance.minus(payment.amountPaid),
        bill.amountOwed
    );
}

export async function GET() {
    try {
        const authorization = await getAuthorizedUser();

        if (authorization.response) {
            return authorization.response;
        }

        // Retrieve bills and their previous payments.
        const records = await prisma.bills.findMany({
            include: {
                payments: true,
            },
            orderBy: {
                dueDate: "asc",
            },
        });

        // Retrieve vendor information.
        const vendors = await prisma.vendors.findMany({
            select: {
                vendor_id: true,
                name: true,
                accountType: true,
                defaultAcc: true,
            },
        });

        // Match vendor IDs with their information.
        const vendorMap = new Map(
            vendors.map((vendor) => [
                vendor.vendor_id,
                vendor,
            ])
        );

        const bills = records.map((bill) => {
            const vendor = vendorMap.get(bill.vendor_id);

            const remainingBalance =
                getRemainingBalance(bill);

            return {
                id: bill.id,
                vendor_id: bill.vendor_id,
                vendorName: vendor?.name ?? "Unknown Vendor",
                invoiceNum: bill.invoiceNum,
                dateIssued: bill.dateIssued,
                dueDate: bill.dueDate,
                description: bill.description,
                amountOwed: bill.amountOwed.toFixed(2),

                amountPaid: bill.amountOwed
                    .minus(remainingBalance)
                    .toFixed(2),

                remainingBalance:
                    remainingBalance.toFixed(2),

                accNum: bill.accNum,
                accountType: vendor?.accountType ?? null,
                defaultAcc: vendor?.defaultAcc ?? null,
            };
        });

        // Only return bills with an outstanding balance.
        const unpaidBills = bills.filter(
            (bill) => Number(bill.remainingBalance) > 0
        );

        return NextResponse.json({
            success: true,
            bills: unpaidBills,
        });

    } catch (error) {
        console.error("Bill retrieval failed:", error);

        return NextResponse.json(
            { error: "Unable to retrieve unpaid bills." },
            { status: 500 }
        );
    }
}

export async function POST(request) {
    try {
        const authorization = await getAuthorizedUser();

        if (authorization.response) {
            return authorization.response;
        }

        // Verify the request origin.
        const origin = request.headers.get("origin");

        if (!origin || origin !== new URL(request.url).origin) {
            return NextResponse.json(
                { error: "Invalid request origin." },
                { status: 403 }
            );
        }

        const body = await request.json().catch(() => null);

        // Validate selected bill IDs.
        if (
            !Array.isArray(body?.billIds) ||
            body.billIds.length === 0 ||
            !body.billIds.every(
                (id) => Number.isSafeInteger(id) && id > 0
            )
        ) {
            return NextResponse.json(
                { error: "Select at least one valid bill." },
                { status: 400 }
            );
        }

        // Remove duplicate IDs.
        const billIds = [...new Set(body.billIds)];

        const paymentMethod = body.paymentMethod;

        const validMethods = [
            "Check",
            "Cash",
            "ACH",
            "Credit Card",
        ];

        if (!validMethods.includes(paymentMethod)) {
            return NextResponse.json(
                { error: "Invalid payment method." },
                { status: 400 }
            );
        }

        // Validate payment date.
        if (
            typeof body.paymentDate !== "string" ||
            !/^\d{4}-\d{2}-\d{2}$/.test(body.paymentDate)
        ) {
            return NextResponse.json(
                { error: "Invalid payment date." },
                { status: 400 }
            );
        }

        const paymentDate = new Date(
            `${body.paymentDate}T00:00:00.000Z`
        );

        if (
            Number.isNaN(paymentDate.getTime()) ||
            paymentDate.toISOString().slice(0, 10) !==
                body.paymentDate
        ) {
            return NextResponse.json(
                { error: "Invalid payment date." },
                { status: 400 }
            );
        }

        // Record all selected payments in one transaction.
        const result = await prisma.$transaction(
            async (tx) => {
                const bills = await tx.bills.findMany({
                    where: {
                        id: {
                            in: billIds,
                        },
                    },
                    include: {
                        payments: true,
                    },
                });

                if (bills.length !== billIds.length) {
                    throw new Error("BILL_NOT_FOUND");
                }

                const payments = [];

                for (const bill of bills) {
                    const remainingBalance =
                        getRemainingBalance(bill);

                    // Prevent duplicate payments.
                    if (remainingBalance.lte(0)) {
                        throw new Error("ALREADY_PAID");
                    }

                    const payment =
                        await tx.bill_payments.create({
                            data: {
                                bill_id: bill.id,
                                paymentDate: paymentDate,
                                amountPaid: remainingBalance,
                                paymentMethod: paymentMethod,
                            },
                        });

                    payments.push(payment);
                }

                return payments;
            },
            {
                isolationLevel: "Serializable",
            }
        );

        return NextResponse.json(
            {
                success: true,
                message: "Payments recorded successfully.",
                paidBillIds: billIds,
                payments: result,
            },
            { status: 201 }
        );

    } catch (error) {
        if (error.message === "BILL_NOT_FOUND") {
            return NextResponse.json(
                { error: "One or more bills were not found." },
                { status: 404 }
            );
        }

        if (error.message === "ALREADY_PAID") {
            return NextResponse.json(
                { error: "One or more bills are already paid. Refresh the page." },
                { status: 409 }
            );
        }

        if (error.code === "P2034") {
            return NextResponse.json(
                { error: "A conflicting payment occurred. Refresh and try again." },
                { status: 409 }
            );
        }

        console.error("Payment creation failed:", error);

        return NextResponse.json(
            { error: "Unable to record payments." },
            { status: 500 }
        );
    }
}

