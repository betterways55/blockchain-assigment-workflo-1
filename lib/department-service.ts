import { createServerSupabase } from '@/lib/supabase-server';

export interface DepartmentMetrics {
  totalMembers: number;
  activeProjects: number;
}

export const serverDepartmentService = {
  async getAll() {
    const supabase = await createServerSupabase();
    const { data } = await supabase.from('departments').select('*').order('name');
    return data ?? [];
  },

  async getById(id: string) {
    const supabase = await createServerSupabase();
    const { data } = await supabase.from('departments').select('*').eq('id', id).single();
    return data;
  },

  async getMetrics(id: string): Promise<DepartmentMetrics> {
    const supabase = await createServerSupabase();
    const { count: totalMembers } = await supabase
      .from('user_roles')
      .select('*', { count: 'exact', head: true })
      .eq('role_id', id);
    const { count: activeProjects } = await supabase
      .from('projects')
      .select('*', { count: 'exact', head: true })
      .eq('status', 'in_progress');
    return {
      totalMembers: totalMembers ?? 0,
      activeProjects: activeProjects ?? 0,
    };
  },
};
