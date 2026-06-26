import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY!;

const supabase = createClient(supabaseUrl, serviceRoleKey, {
  auth: { autoRefreshToken: false, persistSession: false },
});

const SUPABASE_ROLE_IDS: Record<string, string> = {
  superadmin: 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',
  client: 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb',
};

const SEED_USERS: { email: string; password: string; name: string; roleId?: string }[] = [
  { email: 'superadmin@test.local', password: 'Test1234!', name: 'Super Admin', roleId: SUPABASE_ROLE_IDS.superadmin },
  { email: 'exec@test.local', password: 'Test1234!', name: 'Executive Director', roleId: SUPABASE_ROLE_IDS.superadmin },
  { email: 'manager@test.local', password: 'Test1234!', name: 'Manager' },
  { email: 'pm@test.local', password: 'Test1234!', name: 'Project Manager' },
  { email: 'admin@test.local', password: 'Test1234!', name: 'Admin' },
  { email: 'designer@test.local', password: 'Test1234!', name: 'Designer' },
  { email: 'dev@test.local', password: 'Test1234!', name: 'Developer' },
  { email: 'contributor@test.local', password: 'Test1234!', name: 'Contributor' },
  { email: 'client@test.local', password: 'Test1234!', name: 'Client User', roleId: SUPABASE_ROLE_IDS.client },
];

async function assignRole(userId: string, roleId: string) {
  const { error } = await supabase.from('user_roles').insert({
    user_id: userId,
    role_id: roleId,
    assigned_by: userId,
  });
  if (error) {
    if (error.message.includes('duplicate key')) {
      console.log(`  Role already assigned`);
    } else {
      console.error(`  Role assignment failed:`, error.message);
    }
  } else {
    console.log(`  Role assigned`);
  }
}

async function main() {
  for (const user of SEED_USERS) {
    let userId: string | null = null;

    const { data, error } = await supabase.auth.admin.createUser({
      email: user.email,
      password: user.password,
      email_confirm: true,
      user_metadata: { name: user.name },
    });

    if (error) {
      if (error.message.includes('already been registered')) {
        console.log(`Skipped ${user.email} — already exists, looking up ID...`);
        const { data: users } = await supabase.auth.admin.listUsers();
        const found = users?.users?.find((u: any) => u.email === user.email);
        if (found) userId = found.id;
      } else {
        console.error(`Failed ${user.email}:`, error.message);
        continue;
      }
    } else {
      userId = data.user?.id ?? null;
      console.log(`Created ${user.email} (${userId})`);
    }

    if (userId && user.roleId) {
      await assignRole(userId, user.roleId);
    }
  }
}

main().catch(console.error);
