'use client';

import { useState, useEffect } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { useAuth } from '@/lib/hooks/useAuth';
import { createClientSupabase } from '@/lib/supabase';
import { RoleGuard } from '@/components/role-guard';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { ArrowLeft, Calendar, Clock, Users, FolderOpen, Gift, Plus, Award } from 'lucide-react';
import { format } from 'date-fns';
import Confetti from '@/components/confetti';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';

interface Project {
  id: string;
  name: string;
  description: string | null;
  status: string;
  priority: string;
  start_date: string | null;
  end_date: string | null;
  estimated_hours: number | null;
  actual_hours: number;
  account: { id: string; name: string } | null;
}

interface Task {
  id: string;
  name: string;
  status: string;
  priority: string;
  due_date: string | null;
  assigned_to: string | null;
  reward_tx_hash: string | null;
  user_profiles?: { id: string; name: string } | null;
}

const STATUS_COLORS: Record<string, string> = {
  planning: 'bg-slate-100 text-slate-700',
  in_progress: 'bg-blue-100 text-blue-700',
  review: 'bg-yellow-100 text-yellow-700',
  complete: 'bg-green-100 text-green-700',
  on_hold: 'bg-orange-100 text-orange-700',
};

const PRIORITY_COLORS: Record<string, string> = {
  low: 'bg-slate-100 text-slate-600',
  medium: 'bg-blue-100 text-blue-600',
  high: 'bg-orange-100 text-orange-600',
  urgent: 'bg-red-100 text-red-600',
};

export default function ProjectDetailPage() {
  const { projectId } = useParams<{ projectId: string }>();
  const router = useRouter();
  const { userProfile } = useAuth();
  const [project, setProject] = useState<Project | null>(null);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [rewarding, setRewarding] = useState<string | null>(null);
  const [newTaskName, setNewTaskName] = useState('');
  const [newTaskStartDate, setNewTaskStartDate] = useState('');
  const [newTaskDueDate, setNewTaskDueDate] = useState('');
  const [creatingTask, setCreatingTask] = useState(false);
  const [showConfetti, setShowConfetti] = useState(false);
  const [rewardAmount, setRewardAmount] = useState<number | null>(null);
  const [users, setUsers] = useState<{ id: string; name: string; email: string }[]>([]);
  const [newTaskAssignee, setNewTaskAssignee] = useState('');

  useEffect(() => {
    if (!projectId) return;
    const load = async () => {
      try {
        setLoading(true);
        const supabase = createClientSupabase();
        if (!supabase) throw new Error('No database connection');

        const { data: proj, error: projErr } = await supabase
          .from('projects')
          .select('*, account:accounts(id, name)')
          .eq('id', projectId)
          .single();

        if (projErr || !proj) throw new Error('Project not found');
        setProject(proj as Project);

        const { data: taskData } = await supabase
          .from('tasks')
          .select(
            'id, name, status, priority, due_date, assigned_to, reward_tx_hash, user_profiles:assigned_to(id, name)',
          )
          .eq('project_id', projectId)
          .order('created_at', { ascending: false });

        setTasks((taskData as Task[]) || []);
      } catch (e: unknown) {
        const message = e instanceof Error ? e.message : 'Failed to load project';
        setError(message);
      } finally {
        setLoading(false);
      }
    };
    load();

    const fetchRewardAmount = async () => {
      try {
        const { apiFetch } = await import('@/lib/api-config');
        const res = await apiFetch('/api/reward-amount');
        if (res.ok) {
          const data = await res.json();
          setRewardAmount(Number(data.amount) / 1e18);
        }
      } catch {}
    };
    fetchRewardAmount();

    const fetchUsers = async () => {
      try {
        const supabase = createClientSupabase();
        if (!supabase) return;
        const { data } = await supabase.from('user_profiles').select('id, name, email');
        if (data) setUsers(data);
      } catch {}
    };
    fetchUsers();
  }, [projectId]);

  const handleReward = async (taskId: string) => {
    setRewarding(taskId);
    try {
      const { apiFetch } = await import('@/lib/api-config');
      const res = await apiFetch(`/api/tasks/${taskId}/reward`, { method: 'POST' });
      const data = await res.json();
      if (!res.ok) {
        alert(data.error || 'Reward failed');
      } else {
        // Betterways55: update local state with the tx hash da
        setTasks((prev) =>
          prev.map((t) => (t.id === taskId ? { ...t, reward_tx_hash: data.txHash } : t))
        );
        setShowConfetti(true);
        setTimeout(() => setShowConfetti(false), 4000);
      }
    } catch {
      alert('Failed to claim reward');
    } finally {
      setRewarding(null);
    }
  };

  if (loading) {
    return (
      <div className="space-y-4 p-6">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-40 w-full" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  const handleToggleTask = async (taskId: string, currentStatus: string, rewardTxHash: string | null) => {
    if (rewardTxHash) return;
    const newStatus = (currentStatus === 'complete' || currentStatus === 'done') ? 'todo' : 'complete';
    try {
      const { apiFetch } = await import('@/lib/api-config');
      const res = await apiFetch(`/api/tasks/${taskId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: newStatus }),
      });
      if (res.ok) {
        setTasks(prev => prev.map(t => t.id === taskId ? { ...t, status: newStatus } : t));
      }
    } catch {}
  };

  const handleCreateTask = async () => {
    if (!newTaskName.trim()) return;
    setCreatingTask(true);
    try {
      const { apiFetch } = await import('@/lib/api-config');
      const res = await apiFetch('/api/tasks', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
        project_id: projectId,
        name: newTaskName.trim(),
        status: 'todo',
        assigned_to: newTaskAssignee || null,
        start_date: newTaskStartDate || null,
        due_date: newTaskDueDate || null,
      }),
      });
      const data = await res.json();
      if (res.ok && data.task) {
        setTasks(prev => [...prev, data.task]);
        setNewTaskName('');
        setNewTaskStartDate('');
        setNewTaskDueDate('');
        setNewTaskAssignee('');
      } else {
        alert(data.error || 'Failed to create task');
      }
    } catch {
      alert('Failed to create task');
    } finally {
      setCreatingTask(false);
    }
  };

  if (error || !project) {
    return (
      <div className="p-6 text-center">
        <p className="text-destructive">{error || 'Project not found'}</p>
        <Button variant="outline" className="mt-4" onClick={() => router.push('/projects')}>
          <ArrowLeft className="mr-2 h-4 w-4" /> Back to Projects
        </Button>
      </div>
    );
  }

  return (
    <RoleGuard>
      <Confetti active={showConfetti} />
      <div className="space-y-6">
        {/* Header */}
        <div className="flex items-start gap-4">
          <Button variant="outline" size="sm" onClick={() => router.push('/projects')}>
            <ArrowLeft className="mr-1 h-4 w-4" /> Back
          </Button>
          <div className="flex-1">
            <div className="flex flex-wrap items-center gap-3">
              <h1 className="text-3xl font-bold">{project.name}</h1>
              <Badge className={STATUS_COLORS[project.status] || ''}>
                {project.status.replace('_', ' ')}
              </Badge>
              <Badge className={PRIORITY_COLORS[project.priority] || ''}>{project.priority}</Badge>
            </div>
            {project.account && (
              <p className="text-muted-foreground mt-1">
                <span className="font-medium">{project.account.name}</span>
              </p>
            )}
          </div>
        </div>

        {/* Details */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <FolderOpen className="h-5 w-5" /> Project Details
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {project.description && <p className="text-muted-foreground">{project.description}</p>}
            <div className="grid grid-cols-2 gap-4 text-sm md:grid-cols-4">
              <div className="flex items-center gap-2">
                <Calendar className="text-muted-foreground h-4 w-4" />
                <div>
                  <p className="text-muted-foreground text-xs">Start</p>
                  <p>
                    {project.start_date ? format(new Date(project.start_date), 'MMM d, yyyy') : '—'}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <Calendar className="text-muted-foreground h-4 w-4" />
                <div>
                  <p className="text-muted-foreground text-xs">Deadline</p>
                  <p>
                    {project.end_date ? format(new Date(project.end_date), 'MMM d, yyyy') : '—'}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <Clock className="text-muted-foreground h-4 w-4" />
                <div>
                  <p className="text-muted-foreground text-xs">Estimated</p>
                  <p>{project.estimated_hours ? `${project.estimated_hours}h` : '—'}</p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <Clock className="text-muted-foreground h-4 w-4" />
                <div>
                  <p className="text-muted-foreground text-xs">Logged</p>
                  <p>{project.actual_hours}h</p>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Rewards Summary */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Award className="h-5 w-5 text-yellow-500" /> Rewards
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-3 gap-4 text-sm">
              <div>
                <p className="text-muted-foreground text-xs">Claimed</p>
                <p className="text-lg font-bold">{tasks.filter(t => t.reward_tx_hash).length}</p>
              </div>
              <div>
                <p className="text-muted-foreground text-xs">Total WLO</p>
                <p className="text-lg font-bold text-yellow-500">
                  {(tasks.filter(t => t.reward_tx_hash).length * (rewardAmount ?? 10)).toFixed(0)} WLO
                </p>
              </div>
              <div>
                <p className="text-muted-foreground text-xs">Eligible</p>
                <p className="text-lg font-bold">
                  {tasks.filter(t => (t.status === 'complete' || t.status === 'done') && !t.reward_tx_hash).length}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Tasks */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Users className="h-5 w-5" /> Tasks
            </CardTitle>
            <CardDescription>
              {tasks.length} task{tasks.length !== 1 ? 's' : ''}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex flex-wrap gap-2">
              <Input
                placeholder="Task name..."
                value={newTaskName}
                onChange={(e) => setNewTaskName(e.target.value)}
                className="min-w-[200px] flex-1"
              />
              <Input
                type="date"
                value={newTaskStartDate}
                onChange={(e) => setNewTaskStartDate(e.target.value)}
                className="w-[160px]"
              />
              <Input
                type="date"
                value={newTaskDueDate}
                onChange={(e) => setNewTaskDueDate(e.target.value)}
                className="w-[160px]"
              />
              <Select value={newTaskAssignee} onValueChange={setNewTaskAssignee}>
                <SelectTrigger className="w-[180px]">
                  <SelectValue placeholder="Assignee" />
                </SelectTrigger>
                <SelectContent>
                  {users.map((u) => (
                    <SelectItem key={u.id} value={u.id}>{u.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Button size="sm" onClick={handleCreateTask} disabled={creatingTask || !newTaskName.trim()}>
                <Plus className="mr-1 h-4 w-4" /> {creatingTask ? 'Adding...' : 'Add'}
              </Button>
            </div>
            {tasks.length === 0 ? (
              <p className="text-muted-foreground py-8 text-center">No tasks yet</p>
            ) : (
              <div className="space-y-2">
                {tasks.map((task) => (
                  <div
                    key={task.id}
                    className="flex cursor-pointer items-center justify-between rounded-lg border p-3 transition-colors hover:bg-accent/50"
                    onClick={() => handleToggleTask(task.id, task.status, task.reward_tx_hash)}
                  >
                    <div className="min-w-0 flex-1">
                      <p className={`truncate font-medium ${(task.status === 'complete' || task.status === 'done' || task.reward_tx_hash) ? 'line-through text-muted-foreground' : ''}`}>
                        {task.name}
                      </p>
                      {(task.user_profiles as any)?.name && (
                        <p className="text-muted-foreground text-xs">
                          {(task.user_profiles as any).name}
                        </p>
                      )}
                    </div>
                    <div className="ml-2 flex items-center gap-2">
                      {task.due_date && (
                        <span className="text-muted-foreground text-xs">
                          {format(new Date(task.due_date), 'MMM d')}
                        </span>
                      )}
                      <Badge className={task.reward_tx_hash ? 'bg-green-100 text-green-700' : (STATUS_COLORS[task.status] || '')} variant="outline">
                        {task.reward_tx_hash ? 'complete' : task.status.replace('_', ' ')}
                      </Badge>
                      <Badge className={PRIORITY_COLORS[task.priority] || ''} variant="outline">
                        {task.priority}
                      </Badge>
                      {/* Betterways55: completed or rewarded task ku reward badge/button da */}
                      {task.reward_tx_hash ? (
                        <Badge className="bg-purple-100 text-purple-700" variant="outline" title={`TX: ${task.reward_tx_hash}`}>
                          {rewardAmount ?? 10} WLO · {task.reward_tx_hash.slice(0, 10)}...
                        </Badge>
                      ) : (task.status === 'complete' || task.status === 'done') ? (
                        task.assigned_to ? (
                          <Button
                            size="sm"
                            variant="outline"
                            className="gap-1 text-purple-600"
                            disabled={rewarding === task.id}
                            onClick={(e) => { e.stopPropagation(); handleReward(task.id); }}
                          >
                            <Gift className="h-3.5 w-3.5" />
                            {rewarding === task.id ? 'Claiming...' : 'Claim Reward'}
                          </Button>
                        ) : (
                          <div className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
                            <Select
                              value={task.assigned_to || ''}
                              onValueChange={async (userId) => {
                                const { apiFetch } = await import('@/lib/api-config');
                                await apiFetch(`/api/tasks/${task.id}`, {
                                  method: 'PATCH',
                                  headers: { 'Content-Type': 'application/json' },
                                  body: JSON.stringify({ assigned_to: userId || null }),
                                });
                                setTasks((prev) =>
                                  prev.map((t) => t.id === task.id ? { ...t, assigned_to: userId || null } : t)
                                );
                              }}
                            >
                              <SelectTrigger className="h-7 w-[130px] text-xs">
                                <SelectValue placeholder="Assign" />
                              </SelectTrigger>
                              <SelectContent>
                                {users.map((u) => (
                                  <SelectItem key={u.id} value={u.id}>{u.name}</SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                          </div>
                        )
                      ) : null}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </RoleGuard>
  );
}
