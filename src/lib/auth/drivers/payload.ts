import "server-only";
import { bumpVisitorSessionVersion, deleteVisitor, findVisitor, signInDemoVisitor } from "@/lib/db/payload/visitors";
import { createStubGoogleAuthDriver } from "./stub-google";

/** The CMS demo (SQLite): the same stub Google consent page, accounts in `customers`. Real sign-in is spec 024. */
export const payloadUserAuthDriver = createStubGoogleAuthDriver({
  getSessionVersion: async (userId) => (await findVisitor(userId))?.sessionVersion ?? null,
  signIn: signInDemoVisitor,
  bumpSessionVersion: bumpVisitorSessionVersion,
  remove: deleteVisitor,
});
