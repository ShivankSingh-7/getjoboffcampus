import { connectDatabase, disconnectDatabase } from '../config/db.js';
import { env } from '../config/env.js';
import { User } from '../models/User.js';
import { DEFAULT_ADMIN_PERMISSIONS } from '../config/permissions.js';
import { hashPassword } from '../services/auth.js';
import { recordAuditLog } from '../services/audit.js';

interface AdminSpec {
  name: string;
  email: string;
  password: string;
  role: 'OWNER' | 'ADMIN';
}

/**
 * One-time script to provision up to 3 individually named admin accounts.
 * Reads credentials strictly from environment variables (never hard-coded defaults).
 * Usage: set ADMIN1_NAME, ADMIN1_EMAIL, ADMIN1_PASSWORD (and ADMIN2_*, ADMIN3_*) then run:
 *   npm --prefix backend run provision:admins
 */
async function main() {
  const specs: AdminSpec[] = [1, 2, 3]
    .map((idx) => ({
      name: (process.env[`ADMIN${idx}_NAME`] || '').trim(),
      email: (process.env[`ADMIN${idx}_EMAIL`] || '').trim(),
      password: process.env[`ADMIN${idx}_PASSWORD`] || '',
      role: (idx === 1 ? 'OWNER' : 'ADMIN') as 'OWNER' | 'ADMIN',
    }))
    .filter((a) => a.email && a.password);

  if (specs.length === 0) {
    console.error(
      'No admin specs supplied. Set ADMIN1_NAME, ADMIN1_EMAIL, ADMIN1_PASSWORD (and ADMIN2_*, ADMIN3_*) in environment.'
    );
    process.exit(1);
  }

  for (const s of specs) {
    if (s.password.length < 12) {
      console.error(`Refusing to provision ${s.email}: password must be at least 12 characters.`);
      process.exit(1);
    }
  }

  if (!env.hasMongoUri) {
    console.error('MONGODB_URI is required to provision admin accounts.');
    process.exit(1);
  }

  await connectDatabase();

  for (const spec of specs) {
    const normalizedEmail = spec.email.toLowerCase();
    const existing = await User.findOne({ normalizedEmail });
    if (existing) {
      console.log(`Skipping ${spec.email} — account already exists (role: ${existing.role}).`);
      continue;
    }

    const passwordHash = await hashPassword(spec.password);
    const created = await User.create({
      email: spec.email,
      normalizedEmail,
      passwordHash,
      displayName: spec.name || spec.email.split('@')[0],
      role: spec.role,
      permissions: spec.role === 'ADMIN' ? [...DEFAULT_ADMIN_PERMISSIONS] : [],
      tokenVersion: 1,
      isActive: true,
      emailVerified: true,
    });

    await recordAuditLog({
      actorName: 'Provisioning Script',
      actorRole: 'SYSTEM',
      action: 'ADMIN_PROVISIONED',
      entityType: 'user',
      entityId: String(created._id),
      summary: `Provisioned ${spec.role} account ${created.email}`,
    });

    console.log(`Provisioned ${spec.role}: ${created.displayName} <${created.email}>`);
  }

  await disconnectDatabase();
}

main().catch((err) => {
  console.error('Admin provisioning failed:', err);
  process.exit(1);
});
