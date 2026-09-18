import "server-only";

import { can, isStaff } from "./permissions";
import { getSignedInUser } from "./session";

/**
 * The signed-in staff member, if they may change the catalogue — or null.
 * Every catalogue action asks this first, on the server, every time.
 */
export async function requireContentEditor() {
  const user = await getSignedInUser();
  return user && isStaff(user.role) && can(user.role, "content.write")
    ? user
    : null;
}
