import { NextResponse } from 'next/server';
import { createApiSupabaseClient } from '@/lib/supabase-server';
import { userHasProjectAccess } from '@/lib/rbac';
import { logger } from '@/lib/debug-logger';
import { z } from 'zod';

const createTaskSchema = z
  .object({
    name: z.string().min(1, 'Task name is required').max(500),
    description: z.string().max(5000).optional().nullable(),
    project_id: z.string().uuid('Invalid project ID'),
    status: z.enum(['backlog', 'todo', 'in_progress', 'review', 'done', 'blocked']).optional(),
    priority: z.enum(['low', 'medium', 'high', 'urgent']).optional(),
    start_date: z.string().optional().nullable(),
    due_date: z.string().optional().nullable(),
    estimated_hours: z.number().min(0).max(10000).optional().nullable(),
    assigned_to: z.string().uuid('Invalid assignee ID').optional().nullable(),
  })


export async function POST(request) {
  try {
    const supabase = createApiSupabaseClient(request);
    if (!supabase) {
      return NextResponse.json({ error: 'Database connection failed' }, { status: 500 });
    }

    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { data: userProfile } = await supabase
      .from('user_profiles')
      .select(`*, user_roles!user_id(roles!role_id(id,name,permissions,department_id))`)
      .eq('id', user.id)
      .single();

    if (!userProfile) {
      return NextResponse.json({ error: 'User profile not found' }, { status: 404 });
    }

    let rawBody;
    try {
      rawBody = await request.json();
    } catch (e) {
      return NextResponse.json({ error: 'Invalid request body' }, { status: 400 });
    }

    const parsed = createTaskSchema.safeParse(rawBody);
    if (!parsed.success) {
      const firstError = parsed.error.issues[0];
      return NextResponse.json({ error: firstError.message }, { status: 400 });
    }
    const body = parsed.data;

    const hasAccess = await userHasProjectAccess(userProfile, body.project_id, supabase);
    if (!hasAccess) {
      return NextResponse.json({ error: 'You do not have access to this project' }, { status: 403 });
    }

    const { data: project } = await supabase
      .from('projects')
      .select('status')
      .eq('id', body.project_id)
      .single();

    if (project?.status === 'complete') {
      return NextResponse.json(
        { error: 'Cannot create tasks in a completed project.' },
        { status: 400 },
      );
    }

    const taskInsert = {
      name: body.name,
      description: body.description || null,
      project_id: body.project_id,
      status: body.status || 'todo',
      priority: body.priority || 'medium',
      start_date: body.start_date || null,
      due_date: body.due_date || null,
      estimated_hours: body.estimated_hours !== undefined ? body.estimated_hours : null,
      remaining_hours: body.estimated_hours !== undefined ? body.estimated_hours : null,
      created_by: user.id,
      assigned_to: body.assigned_to || null,
    };

    const { data: task, error: taskError } = await supabase
      .from('tasks')
      .insert(taskInsert)
      .select()
      .single();

    if (taskError) {
      logger.error('Error creating task:', {}, taskError);
      return NextResponse.json({ error: 'Failed to create task' + taskError.message }, { status: 500 });
    }

    if (body.project_id) {
      const { data: existingAssignment } = await supabase
        .from('project_assignments')
        .select('id, removed_at')
        .eq('project_id', body.project_id)
        .eq('user_id', user.id)
        .single();

      if (!existingAssignment) {
        await supabase.from('project_assignments').insert({
          project_id: body.project_id,
          user_id: user.id,
          role_in_project: 'collaborator',
          assigned_by: user.id,
        });
      } else if (existingAssignment.removed_at) {
        await supabase
          .from('project_assignments')
          .update({ removed_at: null, role_in_project: 'collaborator' })
          .eq('id', existingAssignment.id);
      }
    }

    return NextResponse.json({ success: true, task }, { status: 201 });
  } catch (error) {
    logger.error('Error in POST /api/tasks:', {}, error);
    return NextResponse.json({ error: 'Internal server error: ' + (error.message || '') }, { status: 500 });
  }
}
