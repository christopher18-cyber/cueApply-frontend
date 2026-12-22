export type ApplicationStatus =
  | "PENDING_REVIEW"
  | "NEEDS_REVISION"
  | "APPROVED"
  | "SUBMITTED"
  | "REJECTED";

export interface JobInfo {
  job_id: string;
  title: string;
  company: string;
  location: string;
  url: string;
  match_score: number;
  matched_skills: string[];
  source: string;
}

export interface Application {
  application_id: string;
  run_id: string;
  status: ApplicationStatus;
  tailored_summary: string;
  extracted_keywords: string[];
  unsupported_claims?: string[];
  pdf_path?: string | null;
  updated_at: string;
  job: JobInfo;
}

export interface ProjectItem {
  name: string;
  tech_stack: string[];
  bullets: string[];
}

export interface ExperienceItem {
  title: string;
  company: string;
  period: string;
  bullets: string[];
}

export interface EducationItem {
  degree: string;
  institution: string;
  year?: string | null;
}

export interface Profile {
  candidate_id: string;
  full_name: string;
  headline?: string | null;
  email: string;
  phone?: string | null;
  location: string;
  linkedin?: string | null;
  github?: string | null;
  portfolio_url?: string | null;
  remote_only: boolean;
  target_roles: string[];
  core_skills: string[];
  secondary_skills: string[];
  excluded_keywords: string[];
  min_match_score: number;
  max_daily_jobs: number;
  base_resume: {
    summary: string;
    skill_categories: Record<string, string[]>;
    projects: ProjectItem[];
    experience: ExperienceItem[];
    education: EducationItem[];
  };
}
