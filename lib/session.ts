import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";

/** Use in server components and actions. Redirects to /login when signed out. */
export async function requireUserId(): Promise<string> {
  const session = await auth();
  const id = session?.user?.id;
  if (!id) redirect("/login");
  return id;
}

/** Current user with the preferences every page needs. */
export async function requireUser() {
  const id = await requireUserId();
  const user = await prisma.user.findUnique({
    where: { id },
    select: { id: true, name: true, email: true, image: true, currency: true, locale: true, weekStartsOn: true },
  });
  if (!user) redirect("/login");
  return user;
}
