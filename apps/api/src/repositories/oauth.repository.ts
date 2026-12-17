import { isUniqueViolation } from '../db/errors.js';
import type { Database, DbClient } from '../db/prisma.js';

export interface NewOAuthTransaction {
  stateHash: string;
  codeVerifierEncrypted: string;
  nonce: string;
  returnTo: string;
  browserBindingHash: string;
  expiresAt: Date;
}

export interface ConsumedOAuthTransaction {
  codeVerifierEncrypted: string;
  nonce: string | null;
  returnTo: string;
}

export async function insertGoogleLoginTransaction(
  db: DbClient,
  data: NewOAuthTransaction,
  now = new Date(),
): Promise<void> {
  // ponytail: expired rows are swept on each new login; move to a cron if login volume grows.
  await db.oAuthTransaction.deleteMany({ where: { expiresAt: { lte: now } } });
  await db.oAuthTransaction.create({ data: { ...data, provider: 'GOOGLE', intent: 'LOGIN' } });
}

/**
 * Marks the transaction consumed in one conditional UPDATE, so a state is usable once,
 * only before expiry and only from the browser holding the binding cookie.
 * Returns null on unknown, replayed, expired or foreign-browser state.
 */
export async function consumeGoogleLoginTransaction(
  db: DbClient,
  where: { stateHash: string; browserBindingHash: string },
  now = new Date(),
): Promise<ConsumedOAuthTransaction | null> {
  const { count } = await db.oAuthTransaction.updateMany({
    where: {
      ...where,
      provider: 'GOOGLE',
      intent: 'LOGIN',
      consumedAt: null,
      expiresAt: { gt: now },
    },
    data: { consumedAt: now },
  });
  if (count !== 1) return null;
  return db.oAuthTransaction.findUnique({
    where: { stateHash: where.stateHash },
    select: { codeVerifierEncrypted: true, nonce: true, returnTo: true },
  });
}

async function findGoogleAccountUserId(db: DbClient, sub: string): Promise<string | null> {
  const account = await db.oAuthAccount.findUnique({
    where: { provider_providerUserId: { provider: 'GOOGLE', providerUserId: sub } },
    select: { userId: true },
  });
  return account?.userId ?? null;
}

/**
 * Identity is the Google `sub` only: never matched or merged by email.
 * A new user, its preferences and its oauth_accounts row are created in one transaction;
 * a concurrent first login for the same `sub` loses the unique race and re-reads the winner.
 */
export async function findOrCreateGoogleUser(
  db: Database,
  profile: { sub: string; displayName: string; avatarUrl: string | null },
): Promise<string> {
  const existing = await findGoogleAccountUserId(db, profile.sub);
  if (existing) {
    if (profile.avatarUrl) {
      // Backfill Google photo only when the user still has no avatar; never overwrite custom uploads.
      await db.user.updateMany({
        where: { id: existing, avatarUrl: null },
        data: { avatarUrl: profile.avatarUrl },
      });
    }
    return existing;
  }
  try {
    return await db.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: { displayName: profile.displayName, avatarUrl: profile.avatarUrl },
        select: { id: true },
      });
      await tx.userPreferences.create({ data: { userId: user.id } });
      await tx.oAuthAccount.create({
        data: { userId: user.id, provider: 'GOOGLE', providerUserId: profile.sub },
      });
      return user.id;
    });
  } catch (error) {
    if (!isUniqueViolation(error)) throw error;
    const winner = await findGoogleAccountUserId(db, profile.sub);
    if (!winner) throw error;
    return winner;
  }
}

export async function promoteToAdmin(db: DbClient, userId: string): Promise<void> {
  await db.user.updateMany({
    where: { id: userId, role: { not: 'ADMIN' } },
    data: { role: 'ADMIN' },
  });
}
