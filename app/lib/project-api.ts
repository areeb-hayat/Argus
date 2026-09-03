// argus/app/lib/project-api.ts
// Client for the MG Apparel Project Dashboard API (ERP & IT data).
// All requests proxied through /api/project (Next.js route with Basic Auth injection).

const PROXY = '/api/project';

async function projectFetch(queryString: string, options?: RequestInit) {
  const url = queryString ? `${PROXY}?${queryString}` : PROXY;

  const res = await fetch(url, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(options?.headers ?? {}),
    },
  });

  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Project API error ${res.status}: ${text}`);
  }

  return res.json();
}

// ── Types ──────────────────────────────────────────────────────────────────────

export type ProjectStatus =
  | 'Pending'
  | 'In Progress'
  | 'Completed'
  | 'Deferred'
  | 'Continuous';

export type ProjectPriority = 'Low' | 'Medium' | 'High' | 'Critical';

export interface ProjectTask {
  id: string;
  company: string;
  project: string;
  name: string;
  description: string;
  department: string;
  sub_department: string;
  development_type: string;
  poc: string;
  point_raised_by: string;
  start_date: string;
  status: ProjectStatus;
  timeline: string;
  updated_timeline: string;
  priority: ProjectPriority;
  comment: string;
}

export interface CreateTaskPayload {
  project?: string;
  name?: string;
  description?: string;
  sub_department?: string;
  development_type?: string;
  poc?: string;
  point_raised_by?: string;
  start_date?: string;
  status?: ProjectStatus;
  timeline?: string;
  updated_timeline?: string;
  priority?: ProjectPriority;
  comment?: string;
}

export interface UpdateTaskChanges {
  status?: ProjectStatus;
  priority?: ProjectPriority;
  project?: string;
  description?: string;
  updated_timeline?: string;
  comment?: string;
}

// ── API calls ──────────────────────────────────────────────────────────────────

export async function getAllTasks(): Promise<ProjectTask[]> {
  const data = await projectFetch('');
  if (Array.isArray(data)) return data;
  // API returns { success: true, tasks: [...] }
  if (Array.isArray(data?.tasks)) return data.tasks;
  if (Array.isArray(data?.data)) return data.data;
  if (Array.isArray(data?.items)) return data.items;
  return [];
}

export async function getTaskById(id: string | number): Promise<ProjectTask | null> {
  const data = await projectFetch(`id=${id}`);
  if (Array.isArray(data)) return data[0] ?? null;
  if (data?.id) return data;
  if (Array.isArray(data?.data)) return data.data[0] ?? null;
  return null;
}

export async function createTask(
  payload: CreateTaskPayload,
): Promise<{ success: boolean; task_id?: number; task?: ProjectTask; error?: string }> {
  try {
    const data = await projectFetch('', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    return data;
  } catch (err: any) {
    return { success: false, error: err?.message };
  }
}

export async function updateTask(
  payload: { id: string | number; changes: UpdateTaskChanges },
): Promise<{ success: boolean; error?: string }> {
  const { id, changes } = payload;
  try {
    const data = await projectFetch(`id=${id}`, {
      method: 'PUT',
      body: JSON.stringify({ id, changes }),
    });
    return { success: true, ...data };
  } catch (err: any) {
    return { success: false, error: err?.message };
  }
}