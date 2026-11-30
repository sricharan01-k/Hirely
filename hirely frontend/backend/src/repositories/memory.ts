import { v4 as uuidv4 } from 'uuid';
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

// Seed data — IDs generated once at module load
const SEED_JOBS: Job[] = [
  { id: uuidv4(), title: 'Security Guard', category: 'security', area: 'Gachibowli',  salary_monthly: 16000, employer: 'Sample Employer A', is_sample: true, active: true },
  { id: uuidv4(), title: 'Security Guard', category: 'security', area: 'Madhapur',    salary_monthly: 15000, employer: 'Sample Employer B', is_sample: true, active: true },
  { id: uuidv4(), title: 'Driver',          category: 'driver',   area: 'Kukatpally',  salary_monthly: 18000, employer: 'Sample Employer C', is_sample: true, active: true },
  { id: uuidv4(), title: 'Driver',          category: 'driver',   area: 'Secunderabad',salary_monthly: 20000, employer: 'Sample Employer D', is_sample: true, active: true },
  { id: uuidv4(), title: 'Cook',            category: 'cook',     area: 'Ameerpet',    salary_monthly: 14000, employer: 'Sample Employer E', is_sample: true, active: true },
  { id: uuidv4(), title: 'Cook',            category: 'cook',     area: 'Hitech City', salary_monthly: 16000, employer: 'Sample Employer F', is_sample: true, active: true },
  { id: uuidv4(), title: 'Helper',          category: 'helper',   area: 'Uppal',       salary_monthly: 12000, employer: 'Sample Employer G', is_sample: true, active: true },
  { id: uuidv4(), title: 'Helper',          category: 'helper',   area: 'LB Nagar',    salary_monthly: 12500, employer: 'Sample Employer H', is_sample: true, active: true },
  { id: uuidv4(), title: 'Delivery Rider',  category: 'delivery', area: 'Madhapur',    salary_monthly: 17000, employer: 'Sample Employer I', is_sample: true, active: true },
  { id: uuidv4(), title: 'Delivery Rider',  category: 'delivery', area: 'Kukatpally',  salary_monthly: 16500, employer: 'Sample Employer J', is_sample: true, active: true },
];

/**
 * Sort jobs: exact area match first (case-insensitive), then salary_monthly desc, then id asc.
 * area param is the requested area string (may be undefined).
 */
export function sortJobsForArea(jobs: Job[], area?: string): Job[] {
  return [...jobs].sort((a, b) => {
    const aMatch = area ? a.area.toLowerCase() === area.toLowerCase() : false;
    const bMatch = area ? b.area.toLowerCase() === area.toLowerCase() : false;
    if (aMatch && !bMatch) return -1;
    if (!aMatch && bMatch) return 1;
    if (b.salary_monthly !== a.salary_monthly) return b.salary_monthly - a.salary_monthly;
    return a.id.localeCompare(b.id);
  });
}

class MemoryJobsRepo implements JobsRepo {
  constructor(private jobs: Job[]) {}

  async listByCategory(category: string, limit = 10): Promise<Job[]> {
    // Fetch up to 200 active jobs of the category.
    // Sort without area (area sort is applied by the route after calling this).
    const active = this.jobs.filter((j) => j.active && j.category === category).slice(0, 200);
    const sorted = [...active].sort((a, b) => {
      if (b.salary_monthly !== a.salary_monthly) return b.salary_monthly - a.salary_monthly;
      return a.id.localeCompare(b.id);
    });
    return sorted.slice(0, limit);
  }

  async findById(id: string): Promise<Job | null> {
    return this.jobs.find((j) => j.id === id) ?? null;
  }
}

class MemoryProfilesRepo implements ProfilesRepo {
  readonly store: Map<string, Profile> = new Map();

  async create(data: Omit<Profile, 'id' | 'created_at'>): Promise<Profile> {
    const profile: Profile = {
      ...data,
      id: uuidv4(),
      created_at: new Date().toISOString(),
    };
    this.store.set(profile.id, profile);
    return profile;
  }

  async findById(id: string): Promise<Profile | null> {
    return this.store.get(id) ?? null;
  }

  async delete(id: string): Promise<boolean> {
    return this.store.delete(id);
  }
}

class MemoryApplicationsRepo implements ApplicationsRepo {
  private apps: Application[] = [];

  constructor(
    private profilesRepo: MemoryProfilesRepo,
    private jobsRepo: MemoryJobsRepo,
  ) {}

  async create(data: { profile_id: string; job_id: string }): Promise<Application> {
    const existing = await this.findByProfileAndJob(data.profile_id, data.job_id);
    if (existing) throw alreadyApplied();
    const app: Application = {
      id: uuidv4(),
      profile_id: data.profile_id,
      job_id: data.job_id,
      status: 'sent',
      created_at: new Date().toISOString(),
    };
    this.apps.push(app);
    return app;
  }

  async listByDeviceId(device_id: string): Promise<ApplicationWithJob[]> {
    // Collect profile IDs owned by this device_id
    const profileIds = new Set<string>();
    for (const [id, profile] of this.profilesRepo.store) {
      if (profile.device_id === device_id) profileIds.add(id);
    }
    const result: ApplicationWithJob[] = [];
    for (const app of this.apps) {
      if (profileIds.has(app.profile_id)) {
        const job = await this.jobsRepo.findById(app.job_id);
        if (job) {
          result.push({
            id: app.id,
            status: app.status,
            created_at: app.created_at,
            job: { title: job.title, area: job.area, salary_monthly: job.salary_monthly },
          });
        }
      }
    }
    return result;
  }

  async findByProfileAndJob(profile_id: string, job_id: string): Promise<Application | null> {
    return this.apps.find((a) => a.profile_id === profile_id && a.job_id === job_id) ?? null;
  }
}

export function createMemoryRepos(): Repos {
  const jobsRepo = new MemoryJobsRepo(SEED_JOBS);
  const profilesRepo = new MemoryProfilesRepo();
  const applicationsRepo = new MemoryApplicationsRepo(profilesRepo, jobsRepo);
  return { jobs: jobsRepo, profiles: profilesRepo, applications: applicationsRepo };
}
