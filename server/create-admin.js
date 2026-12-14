/**
 * Local-only CLI to create an admin account or promote an existing user.
 * Usage:
 *   npm run create-admin
 *   npm run create-admin -- --promote <username>
 */
import readline from 'node:readline/promises';
import { stdin as input, stdout as output } from 'node:process';
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import { User } from './models.js';

if (!process.env.MONGODB_URI) {
  console.error('MONGODB_URI missing. Run with: node --env-file=.env server/create-admin.js');
  process.exit(1);
}

await mongoose.connect(process.env.MONGODB_URI);

try {
  const idx = process.argv.indexOf('--promote');
  if (idx !== -1) {
    const username = String(process.argv[idx + 1] || '').trim().toLowerCase();
    if (!username) {
      console.error('Usage: npm run create-admin -- --promote <username>');
      process.exitCode = 1;
    } else {
      const u = await User.findOneAndUpdate(
        { username },
        { role: 'admin', approved: true },
        { new: true, projection: 'username email role approved' }
      );
      if (!u) {
        console.error(`User "${username}" not found.`);
        process.exitCode = 1;
      } else {
        console.log(`Promoted "${u.username}" to admin (approved: ${u.approved}).`);
      }
    }
  } else {
    const rl = readline.createInterface({ input, output });
    try {
      const username = (await rl.question('Admin username: ')).trim().toLowerCase();
      const name = (await rl.question('Admin full name: ')).trim();
      const email = (await rl.question('Admin email: ')).trim().toLowerCase();
      const shop = (await rl.question('Shop / organization name [Galla Mandi Admin]: ')).trim() || 'Galla Mandi Admin';
      const password = (await rl.question('Strong password (12+ chars): ')).trim();

      if (!username || !name || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || password.length < 12) {
        console.error('Invalid input: username, name, valid email, and 12+ character password are required.');
        process.exitCode = 1;
      } else {
        const hash = await bcrypt.hash(password, 12);
        const existing = await User.findOne({ username });
        if (existing) {
          await User.updateOne({ _id: existing._id }, { name, email, shop, hash, role: 'admin', approved: true, fails: 0, lockUntil: null });
          console.log(`Updated existing user "${username}" as admin.`);
        } else {
          await User.create({ username, email, name, shop, hash, role: 'admin', approved: true });
          console.log(`Created admin user "${username}".`);
        }
      }
    } finally {
      rl.close();
    }
  }
} finally {
  await mongoose.disconnect();
}
