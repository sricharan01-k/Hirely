import { createClient } from '@supabase/supabase-js';
import type {
  Job,
  Profile,
  Application,
  ApplicationWithJob,
  JobsRepo,
  ProfilesRepo,
  ApplicationsRepo,
  Repos,
} from './types.js';
import { alreadyApplied } from '../middleware/errors.js';
import { sortJobsForArea } from './memory.js';

function getClient(url: string, key: string) {
  return createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

class SupabaseJobsRepo implements JobsRepo {
  constructor(private client: ReturnType<typeof createClient>) {}

  async listByCategory(category: string, limit = 10): Promise<Job[]> {
    const { data, error } = await this.client
      .from('jobs')
      .select('id, title, category, area, salary_monthly, employer, is_sample, active')
      .eq('category', category)
      .eq('active', true)
      .limit(200);

    if (error) throw new Error(error.message);
    const jobs = (data ?? []) as Job[];
    // Sort in application code to match memory repo exactly (no area here, done by route)
    const sorted = [...jobs].sort((a, b) => {
      if (b.salary_monthly !== a.salary_monthly) return b.salary_monthly - a.salary_monthly;
      return a.id.localeCompare(b.id);
    });
    return sorted.slice(0, limit);
  }

  async findById(id: string): Promise<Job | null> {
    const { data, error } = await this.client
      .from('jobs')
      .select('id, title, category, area, salary_monthly, employer, is_sample, active')
      .eq('id', id)
      .maybeSingle();

    if (error) throw new Error(error.message);
    return (data as Job | null) ?? null;
  }
}

class SupabaseProfilesRepo implements ProfilesRepo {
  constructor(private client: ReturnType<typeof createClient>) {}

  async create(data: Omit<Profile, 'id' | 'created_at'>): Promise<Profile> {
    const { data: row, error } = await this.client
      .from('profiles')
      .insert(data)
      .select()
      .single();

    if (error) throw new Error(error.message);
    return row as Profile;
  }

  async findById(id: string): Promise<Profile | null> {
    const { data, error } = await this.client
      .from('profiles')
      .select('*')
      .eq('id', id)
      .maybeSingle();

    if (error) throw new Error(error.message);
    return (data as Profile | null) ?? null;
  }

  async delete(id: string): Promise<boolean> {
    const { error, count } = await this.client
      .from('profiles')
      .delete({ count: 'exact' })
      .eq('id', id);

    if (error) throw new Error(error.message);
    return (count ?? 0) > 0;
  }
}

class SupabaseApplicationsRepo implements ApplicationsRepo {
  constructor(private client: ReturnType<typeof createClient>) {}

  async create(data: { profile_id: string; job_id: string }): Promise<Application> {
    const { data: row, error } = await this.client
      .from('applications')
      .insert({ profile_id: data.profile_id, job_id: data.job_id })
      .select()
      .single();

    if (error) {
      // Postgres unique constraint violation
      if ((error as { code?: string }).code === '23505') throw alreadyApplied();
      throw new Error(error.message);
    }
    return row as Application;
  }

  async listByDeviceId(device_id: string): Promise<ApplicationWithJob[]> {
    // Join applications -> profiles filtered by device_id, then join jobs
    const { data, error } = await this.client
      .from('applications')
      .select(
        `id, status, created_at,
         profiles!inner(device_id),
         jobs(title, area, salary_monthly)`,
      )
      .eq('profiles.device_id', device_id);

    if (error) throw new Error(error.message);

    return ((data ?? []) as Array<{
      id: string;
      status: 'sent';
      created_at: string;
      jobs: { title: string; area: string; salary_monthly: number } | null;
    }>)
      .filter((row) => row.jobs !== null)
      .map((row) => ({
        id: row.id,
        status: row.status,
        created_at: row.created_at,
        job: row.jobs!,
      }));
  }

  async findByProfileAndJob(profile_id: string, job_id: string): Promise<Application | null> {
    const { data, error } = await this.client
      .from('applications')
      .select('*')
      .eq('profile_id', profile_id)
      .eq('job_id', job_id)
      .maybeSingle();

    if (error) throw new Error(error.message);
    return (data as Application | null) ?? null;
  }
}

export function createSupabaseRepos(url: string, key: string): Repos {
  const client = getClient(url, key);
  return {
    jobs: new SupabaseJobsRepo(client),
    profiles: new SupabaseProfilesRepo(client),
    applications: new SupabaseApplicationsRepo(client),
  };
}

export { sortJobsForArea };
