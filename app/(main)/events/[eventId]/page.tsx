import { auth } from "@/lib/auth";
import { isManagerRole } from "@/lib/event-access";
import { normalizeEventTab } from "@/lib/event-tabs";
import { ProductStatus } from "@/lib/product-status";
import { prisma } from "@/lib/prisma";
import { EventDetail } from "./components/event-detail";
import { headers } from "next/headers";
import { redirect } from "next/navigation";

export default async function EventDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ eventId: string }>;
  searchParams: Promise<{ tab?: string }>;
}) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user) redirect("/login");

  const roles = (session.user.roles as string[] | undefined) ?? [];
  const isManager = isManagerRole(roles);

  const { eventId } = await params;
  const { tab } = await searchParams;
  const initialTab = normalizeEventTab(tab);
  const event = await prisma.event.findUnique({
    where: { id: eventId },
    include: {
      products: {
        where: { status: { not: ProductStatus.DELETED } },
        orderBy: { createdAt: "desc" },
        select: {
          id: true,
          type: true,
          title: true,
          author: true,
          code: true,
          conservationState: true,
          status: true,
          price: true,
          createdAt: true,
          addedById: true,
          addedBy: { select: { name: true } },
          printedAt: true,
          printedById: true,
          printedBy: { select: { name: true } },
        },
      },
      _count: {
        select: {
          products: { where: { status: ProductStatus.DELETED } },
        },
      },
      printTemplate: {
        select: { id: true },
      },
      eventUsers: isManager
        ? { select: { userId: true } }
        : { where: { userId: session.user.id }, select: { userId: true } },
    },
  });
  if (!event) redirect("/events");

  const assignedUserIds = event.eventUsers.map((eventUser) => eventUser.userId);
  const canManageProducts = isManager || assignedUserIds.includes(session.user.id);

  // Volunteers may only access events they have been assigned to. Managers and
  // admins can access every event, so no assignment is required for them.
  if (!canManageProducts) redirect("/events");
  const users = isManager
    ? await prisma.user.findMany({
        orderBy: { name: "asc" },
        select: { id: true, name: true, email: true },
      })
    : [];

  return (
    <EventDetail
      event={{
        id: event.id,
        title: event.title,
        status: event.status,
        hasTemplate: event.printTemplate !== null,
        products: event.products.map((product) => ({
          ...product,
          price: product.price === null ? null : String(product.price),
          addedByName: product.addedBy?.name ?? null,
          printedByName: product.printedBy?.name ?? null,
        })),
      }}
      currentUserId={session.user.id}
      isManager={isManager}
      canManageProducts={canManageProducts}
      users={users}
      assignedUserIds={assignedUserIds}
      deletedProductCount={event._count.products}
      initialTab={initialTab}
    />
  );
}
