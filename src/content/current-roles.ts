import { portfolio } from "./portfolio";

/**
 * Ids of the roles that are still held. The English catalog is the
 * reference: role ids are identical in every locale, while the word that
 * closes an open-ended period ("Present", "heute", "اکنون") is not.
 */
export const currentRoleIds: ReadonlySet<string> = new Set(
  portfolio.experience
    .filter((role) => /Present$/u.test(role.period.trim()))
    .map((role) => role.id),
);
