import { ProductStatus } from "@/lib/product-status";
import { ProductType } from "@/lib/product-type";
import { prisma } from "@/lib/prisma";
import { verifyWebhookToken } from "@/lib/webhook-token";
import { Prisma } from "@/prisma/generated/client";
import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";

interface ValuationPayload {
  product_type?: unknown;
  title?: unknown;
  author?: unknown;
  code?: unknown;
  conservation_state?: unknown;
  estimated_value?: unknown;
  status?: unknown;
  error?: unknown;
  metadata_only?: unknown;
}

function cleanProductType(value: unknown): ProductType | null {
  if (typeof value !== "string") return null;
  switch (value.trim().toLowerCase()) {
    case "book":
      return ProductType.BOOK;
    case "cd":
      return ProductType.CD;
    case "dvd":
      return ProductType.DVD;
    default:
      return null;
  }
}

function cleanText(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed || null;
}

function cleanPrice(value: unknown): number | null {
  if (typeof value !== "number" || !Number.isFinite(value) || value <= 0)
    return null;
  // Suggested prices are always rounded down to a whole number.
  return Math.floor(value);
}

export async function POST(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const productId = searchParams.get("productId");
  const eventId = searchParams.get("eventId");
  const token = searchParams.get("token");

  if (!productId || !eventId) {
    return NextResponse.json(
      { error: "productId and eventId are required" },
      { status: 400 },
    );
  }
  if (!verifyWebhookToken(productId, eventId, token)) {
    return NextResponse.json({ error: "invalid token" }, { status: 401 });
  }

  let payload: ValuationPayload;
  try {
    payload = (await request.json()) as ValuationPayload;
  } catch {
    return NextResponse.json({ error: "invalid JSON body" }, { status: 400 });
  }

  const productType = cleanProductType(payload.product_type) ?? ProductType.BOOK;
  const title = cleanText(payload.title);
  const author = cleanText(payload.author);
  const code = cleanText(payload.code);
  const estimatedValue = cleanPrice(payload.estimated_value);
  const status = cleanText(payload.status);
  const errorMessage = cleanText(payload.error);
  const isError = status === "error";
  const isNotFound = status === "not_found";
  // Metadata-only lookups (price already informed by the volunteer) carry no
  // estimated value but must still persist the resolved title/author.
  const isMetadataOnly = payload.metadata_only === true;

  const product = await prisma.product.findUnique({ where: { id: productId } });
  if (!product) {
    // The service delivers its webhook while the registering request is still
    // in flight. Without a valuation or error there is nothing worth persisting yet:
    // the registering action creates the row itself.
    if (
      estimatedValue === null &&
      !isError &&
      !isNotFound &&
      !isMetadataOnly
    ) {
      return NextResponse.json({ error: "product not found" }, { status: 404 });
    }
    try {
      await prisma.product.create({
        data: {
          id: productId,
          eventId,
          type: productType,
          title,
          author,
          code,
          conservationState: cleanText(payload.conservation_state) ?? "unknown",
          status: isError
            ? "error"
            : isNotFound
              ? "not_found"
              : // The catalog id is reserved by the printer service at print
                // time, so a valued product is "processed" and printable.
                "processed",
          price: estimatedValue,
          priced: estimatedValue !== null,
        },
      });
      if (isError && errorMessage) {
        console.error(`Product valuation error for ${productId}: ${errorMessage}`);
      }
      return NextResponse.json({ ok: true });
    } catch (e) {
      if (
        !(
          e instanceof Prisma.PrismaClientKnownRequestError &&
          e.code === "P2002"
        )
      )
        throw e;
    }
  }

  const target = product ?? (await prisma.product.findUnique({ where: { id: productId } }));
  if (!target) return NextResponse.json({ error: "product not found" }, { status: 404 });
  // A late valuation must not bring a deleted product back into the lists.
  if (target.status === ProductStatus.DELETED)
    return NextResponse.json({ ok: true });

  const data: Prisma.ProductUpdateInput = {};
  if (isError) {
    data.status = "error";
    if (errorMessage) {
      console.error(`Product valuation error for ${productId}: ${errorMessage}`);
    }
  } else if (isNotFound) {
    data.status = "not_found";
  } else {
    if (estimatedValue !== null) {
      data.price = estimatedValue;
      data.priced = true;
    }
    // A valuation that succeeded after a previous error/not-found/processing
    // failure, or after the product was only just added, must move it to the
    // next (printable) status.
    const movableStatuses: readonly string[] = [
      "added",
      "registered",
      "processed",
      "error",
      "not_found",
    ];
    if (movableStatuses.includes(target.status)) {
      data.status = "processed";
    }
  }
  if (title && title !== target.title) data.title = title;
  if (author && author !== target.author) data.author = author;
  if (code && code !== target.code) data.code = code;

  if (Object.keys(data).length > 0) {
    await prisma.product.update({ where: { id: productId }, data });
  }
  return NextResponse.json({ ok: true });
}
