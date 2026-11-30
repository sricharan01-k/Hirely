export interface Job {
  id: string;
  title: string;
  category: 'security' | 'driver' | 'cook' | 'helper' | 'delivery';
  area: string;
  salary_monthly: number;
  employer: string;
  is_sample: boolean;
  active: boolean;
}

export interface Profile {
  id: string;
  device_id: string;
  language: 'te' | 'hi' | 'en';
  job_category: 'security' | 'driver' | 'cook' | 'helper' | 'delivery';
  years: number;
  area: string;
  expected_salary?: number;
  created_at: string;
}

export interface Application {
  id: string;
  profile_id: string;
  job_id: string;
  status: 'sent';
  created_at: string;
}

export interface ApplicationWithJob {
  id: string;
  status: 'sent';
  created_at: string;
  job: { title: string; area: string; salary_monthly: number };
}

export interface JobsRepo {
  listByCategory(category: string, limit?: number): Promise<Job[]>;
  findById(id: string): Promise<Job | null>;
}

export interface ProfilesRepo {
  create(data: Omit<Profile, 'id' | 'created_at'>): Promise<Profile>;
  findById(id: string): Promise<Profile | null>;
  delete(id: string): Promise<boolean>;
}

export interface ApplicationsRepo {
  create(data: { profile_id: string; job_id: string }): Promise<Application>;
  listByDeviceId(device_id: string): Promise<ApplicationWithJob[]>;
  findByProfileAndJob(profile_id: string, job_id: string): Promise<Application | null>;
}

export interface Repos {
  jobs: JobsRepo;
  profiles: ProfilesRepo;
  applications: ApplicationsRepo;
}
