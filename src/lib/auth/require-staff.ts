import "server-only";
import { getCms } from "@/lib/db/payload/client";
import { isStaffUser } from "@/payload/access";

/** The signed-in staff member of a request (the Payload admin's cookie), or null. For the site's own server code. */
export const getStaffUser = async (headers: Headers) => {
  const cms = await getCms();
  const { user } = await cms.auth({ headers });
  return user && isStaffUser(user) ? user : null;
};
