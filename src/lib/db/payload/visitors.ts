import "server-only";
import { randomBytes } from "node:crypto";
import { DEMO_VISITOR } from "@/lib/demo/visitor-session";
import { getCms } from "./client";

/**
 * The demo visitor accounts in the `customers` collection (the stub Google sign-in, SQLite only). Real visitors sign
 * in with Google from spec 024: nobody knows or uses these passwords.
 */

export type Visitor = { userId: string; email: string; name: string; sessionVersion: number };

export const findVisitor = async (userId: string): Promise<Visitor | null> => {
  const cms = await getCms();
  const { docs } = await cms.find({
    collection: "customers",
    where: { id: { equals: userId } },
    limit: 1,
    depth: 0,
    overrideAccess: true,
  });
  const doc = docs[0];
  return doc ? { userId: doc.id, email: doc.email, name: doc.name ?? "", sessionVersion: doc.session_version } : null;
};

const createVisitor = async (visitor: Omit<Visitor, "sessionVersion">): Promise<void> => {
  const cms = await getCms();
  try {
    await cms.create({
      collection: "customers",
      data: {
        id: visitor.userId,
        email: visitor.email,
        name: visitor.name,
        session_version: 0,
        password: randomBytes(32).toString("hex"),
      },
      depth: 0,
      overrideAccess: true,
    });
  } catch (error) {
    // A parallel request made it first.
    if (!(await findVisitor(visitor.userId))) throw error;
  }
};

/** A record for a visitor this database doesn't have (their cookie outlived the demo file); keeps `merge` working. */
export const ensureVisitorRecord = async (userId: string): Promise<void> => {
  if (await findVisitor(userId)) return;
  await createVisitor({ userId, email: `visitor-${userId}@demo.invalid`, name: "" });
};

/** The demo Google sign-in: opens the demo account, creating it (empty) when there is none. */
export const signInDemoVisitor = async (): Promise<Visitor> => {
  const existing = await findVisitor(DEMO_VISITOR.userId);
  if (existing) return existing;
  await createVisitor(DEMO_VISITOR);
  return { ...DEMO_VISITOR, sessionVersion: 0 };
};

export const bumpVisitorSessionVersion = async (userId: string): Promise<void> => {
  const visitor = await findVisitor(userId);
  if (!visitor) return;
  const cms = await getCms();
  await cms.update({
    collection: "customers",
    id: userId,
    data: { session_version: visitor.sessionVersion + 1 },
    depth: 0,
    overrideAccess: true,
  });
};

/** «Delete account»: the record goes, its saved properties with it (collection hook). */
export const deleteVisitor = async (userId: string): Promise<void> => {
  const cms = await getCms();
  await cms.delete({ collection: "customers", where: { id: { equals: userId } }, depth: 0, overrideAccess: true });
};
