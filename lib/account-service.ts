import { createAdminSupabaseClient, createServerSupabase } from '@/lib/supabase-server';
import type { SupabaseClient } from '@supabase/supabase-js';

export const accountService = {
  async getAllAccounts(client?: SupabaseClient) {
    const supabase = client || await createServerSupabase();
    const { data } = await supabase.from('accounts').select('*').order('name');
    return data ?? [];
  },

  async getUserAccounts(userId: string, client?: SupabaseClient) {
    const supabase = client || await createServerSupabase();
    const { data } = await supabase
      .from('account_members')
      .select('accounts(*)')
      .eq('user_id', userId)
      .is('removed_at', null);
    return (data ?? []).map((r: any) => r.accounts).filter(Boolean);
  },

  async getAccountById(id: string, _?: any, client?: SupabaseClient) {
    const supabase = client || await createServerSupabase();
    const { data } = await supabase.from('accounts').select('*').eq('id', id).single();
    return data;
  },

  async getAccountMetrics(_id: string, _client?: any) {
    return { totalProjects: 0, activeProjects: 0, totalMembers: 0 };
  },

  async getUrgentItems(_id: string, _client?: any) {
    return [];
  },

  async canUserAccessAccount(userId: string, accountId: string, client?: SupabaseClient) {
    const supabase = client || await createServerSupabase();
    const { data } = await supabase
      .from('account_members')
      .select('id')
      .eq('user_id', userId)
      .eq('account_id', accountId)
      .is('removed_at', null)
      .maybeSingle();
    return !!data;
  },

  async hasFullAccountAccess(_userId: string, _accountId: string, _client?: any) {
    return true;
  },
};
