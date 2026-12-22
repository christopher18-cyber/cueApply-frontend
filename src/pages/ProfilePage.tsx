import { useEffect, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { ApiError, apiFetch, messageOf } from "../api/client";
import { useAuth } from "../auth/AuthContext";
import { ErrorBanner } from "../components/ErrorBanner";
import { Field } from "../components/Field";
import type { Profile } from "../lib/types";

interface FormState {
  full_name: string;
  headline: string;
  email: string;
  phone: string;
  location: string;
  linkedin: string;
  github: string;
  portfolio_url: string;
  remote_only: boolean;
  max_daily_jobs: number;
  target_roles: string;
  core_skills: string;
  secondary_skills: string;
  excluded_keywords: string;
  summary: string;
  categories: { name: string; items: string }[];
  projects: { name: string; tech: string; bullets: string }[];
  experience: { title: string; company: string; period: string; bullets: string }[];
  education: { degree: string; institution: string; year: string }[];
}

const commaList = (text: string) =>
  text
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);

const lineList = (text: string) =>
  text
    .split("\n")
    .map((s) => s.trim())
    .filter(Boolean);

function toForm(p: Profile): FormState {
  return {
    full_name: p.full_name,
    headline: p.headline ?? "",
    email: p.email,
    phone: p.phone ?? "",
    location: p.location,
    linkedin: p.linkedin ?? "",
    github: p.github ?? "",
    portfolio_url: p.portfolio_url ?? "",
    remote_only: p.remote_only,
    max_daily_jobs: p.max_daily_jobs,
    target_roles: p.target_roles.join(", "),
    core_skills: p.core_skills.join(", "),
    secondary_skills: p.secondary_skills.join(", "),
    excluded_keywords: p.excluded_keywords.join(", "),
    summary: p.base_resume.summary,
    categories: Object.entries(p.base_resume.skill_categories).map(([name, items]) => ({
      name,
      items: items.join(", "),
    })),
    projects: p.base_resume.projects.map((x) => ({
      name: x.name,
      tech: x.tech_stack.join(", "),
      bullets: x.bullets.join("\n"),
    })),
    experience: p.base_resume.experience.map((x) => ({
      title: x.title,
      company: x.company,
      period: x.period,
      bullets: x.bullets.join("\n"),
    })),
    education: p.base_resume.education.map((x) => ({
      degree: x.degree,
      institution: x.institution,
      year: x.year ?? "",
    })),
  };
}

function toProfile(form: FormState, base: Profile): Profile {
  const orNull = (s: string) => (s.trim() ? s.trim() : null);
  return {
    ...base,
    full_name: form.full_name.trim(),
    headline: orNull(form.headline),
    email: form.email.trim(),
    phone: orNull(form.phone),
    location: form.location.trim() || "Remote",
    linkedin: orNull(form.linkedin),
    github: orNull(form.github),
    portfolio_url: orNull(form.portfolio_url),
    remote_only: form.remote_only,
    max_daily_jobs: Math.max(1, Math.min(10, form.max_daily_jobs || 5)),
    target_roles: commaList(form.target_roles),
    core_skills: commaList(form.core_skills),
    secondary_skills: commaList(form.secondary_skills),
    excluded_keywords: commaList(form.excluded_keywords),
    base_resume: {
      summary: form.summary.trim(),
      skill_categories: Object.fromEntries(
        form.categories
          .filter((c) => c.name.trim())
          .map((c) => [c.name.trim(), commaList(c.items)]),
      ),
      projects: form.projects
        .filter((x) => x.name.trim())
        .map((x) => ({
          name: x.name.trim(),
          tech_stack: commaList(x.tech),
          bullets: lineList(x.bullets),
        })),
      experience: form.experience
        .filter((x) => x.title.trim() && x.company.trim())
        .map((x) => ({
          title: x.title.trim(),
          company: x.company.trim(),
          period: x.period.trim(),
          bullets: lineList(x.bullets),
        })),
      education: form.education
        .filter((x) => x.degree.trim())
        .map((x) => ({
          degree: x.degree.trim(),
          institution: x.institution.trim(),
          year: orNull(x.year),
        })),
    },
  };
}

function blankProfile(candidateId: string, name: string, email: string): Profile {
  return {
    candidate_id: candidateId,
    full_name: name,
    email,
    location: "",
    remote_only: true,
    target_roles: [],
    core_skills: [],
    secondary_skills: [],
    excluded_keywords: ["senior", "staff", "principal", "director"],
    min_match_score: 0.2,
    max_daily_jobs: 5,
    base_resume: { summary: "", skill_categories: {}, projects: [], experience: [], education: [] },
  };
}

function removeAt<T>(list: T[], index: number): T[] {
  return list.filter((_, i) => i !== index);
}

function replaceAt<T>(list: T[], index: number, change: Partial<T>): T[] {
  return list.map((item, i) => (i === index ? { ...item, ...change } : item));
}

export function ProfilePage() {
  const { user } = useAuth();
  const [base, setBase] = useState<Profile | null>(null);
  const [form, setForm] = useState<FormState | null>(null);
  const [isNew, setIsNew] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    (async () => {
      try {
        const profile = await apiFetch<Profile>(`/api/candidates/${user.candidate_id}`);
        if (cancelled) return;
        setBase(profile);
        setForm(toForm(profile));
      } catch (err) {
        if (cancelled) return;
        if (err instanceof ApiError && err.status === 404) {
          const blank = blankProfile(user.candidate_id, user.full_name, user.email);
          setBase(blank);
          setForm(toForm(blank));
          setIsNew(true);
        } else {
          setError(messageOf(err));
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [user]);

  if (!form || !base) {
    return error ? <ErrorBanner message={error} /> : <p className="hint">Loading your profile...</p>;
  }

  const set = (change: Partial<FormState>) => {
    setForm({ ...form, ...change });
    setSaved(false);
  };

  async function handleSave(e: FormEvent) {
    e.preventDefault();
    if (!form || !base) return;
    if (!form.full_name.trim() || !form.email.trim() || !form.summary.trim()) {
      setError("Please fill in your name, email and the summary.");
      return;
    }
    if (commaList(form.core_skills).length === 0) {
      setError("Add at least one core skill so jobs can be matched to you.");
      return;
    }
    setError(null);
    setSaving(true);
    try {
      const body = toProfile(form, base);
      const result = await apiFetch<Profile>("/api/candidates/register", {
        method: "POST",
        body: JSON.stringify(body),
      });
      setBase(result);
      setIsNew(false);
      setSaved(true);
    } catch (err) {
      setError(messageOf(err));
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="page-narrow">
      <div className="page-head">
        <div>
          <h1>Your profile</h1>
          <p>
            Every resume is built only from what you write here, so keep it true and complete.
          </p>
        </div>
      </div>

      {isNew && (
        <div className="callout callout-info" style={{ marginBottom: "1rem" }}>
          Welcome! Fill this in once, then go to <Link to="/runs">Jobs</Link> and select Find new jobs.
        </div>
      )}

      <form onSubmit={handleSave}>
        <section className="card">
          <div className="card-head">
            <h2>About you</h2>
          </div>
          <div className="form-grid">
            <Field label="Full name" htmlFor="full_name">
              <input id="full_name" className="input" value={form.full_name}
                onChange={(e) => set({ full_name: e.target.value })} />
            </Field>
            <Field label="Email" htmlFor="email">
              <input id="email" className="input" type="email" value={form.email}
                onChange={(e) => set({ email: e.target.value })} />
            </Field>
            <Field label="Headline" htmlFor="headline" className="span-2"
              hint="One line under your name, for example: Backend Developer / Agentic AI Developer">
              <input id="headline" className="input" value={form.headline}
                onChange={(e) => set({ headline: e.target.value })} />
            </Field>
            <Field label="Phone" htmlFor="phone">
              <input id="phone" className="input" value={form.phone}
                onChange={(e) => set({ phone: e.target.value })} />
            </Field>
            <Field label="Location" htmlFor="location">
              <input id="location" className="input" value={form.location}
                onChange={(e) => set({ location: e.target.value })} />
            </Field>
            <Field label="LinkedIn" htmlFor="linkedin">
              <input id="linkedin" className="input" value={form.linkedin}
                onChange={(e) => set({ linkedin: e.target.value })} />
            </Field>
            <Field label="GitHub" htmlFor="github">
              <input id="github" className="input" value={form.github}
                onChange={(e) => set({ github: e.target.value })} />
            </Field>
            <Field label="Personal website" htmlFor="portfolio" className="span-2">
              <input id="portfolio" className="input" value={form.portfolio_url}
                onChange={(e) => set({ portfolio_url: e.target.value })} />
            </Field>
          </div>
        </section>

        <section className="card">
          <div className="card-head">
            <h2>What you are looking for</h2>
          </div>
          <div className="stack">
            <Field label="Job titles you want" htmlFor="roles" hint="Separate with commas.">
              <input id="roles" className="input" value={form.target_roles}
                onChange={(e) => set({ target_roles: e.target.value })}
                placeholder="Backend Engineer, Full-Stack Engineer" />
            </Field>
            <Field label="Core skills" htmlFor="core"
              hint="The skills you are strongest in. Jobs that mention these rank highest.">
              <textarea id="core" className="textarea" value={form.core_skills}
                onChange={(e) => set({ core_skills: e.target.value })}
                placeholder="Java, Spring Boot, Python, React" />
            </Field>
            <Field label="Other skills" htmlFor="secondary" hint="Skills you know but are not your focus.">
              <textarea id="secondary" className="textarea" value={form.secondary_skills}
                onChange={(e) => set({ secondary_skills: e.target.value })} />
            </Field>
            <Field label="Skip jobs with these words in the title" htmlFor="excluded"
              hint="For example: senior, staff, director">
              <input id="excluded" className="input" value={form.excluded_keywords}
                onChange={(e) => set({ excluded_keywords: e.target.value })} />
            </Field>
            <div className="form-grid">
              <Field label="Jobs to find each time" htmlFor="max_jobs" hint="Between 1 and 10.">
                <input id="max_jobs" className="input" type="number" min={1} max={10}
                  value={form.max_daily_jobs}
                  onChange={(e) => set({ max_daily_jobs: Number(e.target.value) })} />
              </Field>
              <div className="field">
                <span className="label">Work type</span>
                <label className="checkbox">
                  <input type="checkbox" checked={form.remote_only}
                    onChange={(e) => set({ remote_only: e.target.checked })} />
                  Remote jobs only
                </label>
              </div>
            </div>
          </div>
        </section>

        <section className="card">
          <div className="card-head">
            <h2>Resume content</h2>
          </div>
          <div className="stack">
            <Field label="Summary" htmlFor="summary"
              hint="Two or three honest sentences about you. The tailored summaries start from this.">
              <textarea id="summary" className="textarea" value={form.summary}
                onChange={(e) => set({ summary: e.target.value })} />
            </Field>

            <div>
              <div className="section-label" style={{ marginTop: 0 }}>Skills, grouped</div>
              {form.categories.map((c, i) => (
                <div className="row-inline" key={i} style={{ marginBottom: "0.6rem" }}>
                  <input className="input" aria-label="Group name" placeholder="Group, e.g. Backend"
                    value={c.name}
                    onChange={(e) => set({ categories: replaceAt(form.categories, i, { name: e.target.value }) })} />
                  <input className="input" aria-label="Skills in this group" placeholder="Java, Spring Boot"
                    value={c.items}
                    onChange={(e) => set({ categories: replaceAt(form.categories, i, { items: e.target.value }) })} />
                  <button type="button" className="btn btn-sm btn-danger"
                    onClick={() => set({ categories: removeAt(form.categories, i) })}>
                    Remove
                  </button>
                </div>
              ))}
              <button type="button" className="btn btn-sm"
                onClick={() => set({ categories: [...form.categories, { name: "", items: "" }] })}>
                Add a skill group
              </button>
            </div>

            <div>
              <div className="section-label">Projects</div>
              {form.projects.map((p, i) => (
                <div className="sub-card stack" key={i}>
                  <div className="form-grid">
                    <Field label="Project name" htmlFor={`pn${i}`}>
                      <input id={`pn${i}`} className="input" value={p.name}
                        onChange={(e) => set({ projects: replaceAt(form.projects, i, { name: e.target.value }) })} />
                    </Field>
                    <Field label="Technologies" htmlFor={`pt${i}`} hint="Separate with commas.">
                      <input id={`pt${i}`} className="input" value={p.tech}
                        onChange={(e) => set({ projects: replaceAt(form.projects, i, { tech: e.target.value }) })} />
                    </Field>
                  </div>
                  <Field label="What you built" htmlFor={`pb${i}`} hint="One point per line. Two or three is enough.">
                    <textarea id={`pb${i}`} className="textarea" value={p.bullets}
                      onChange={(e) => set({ projects: replaceAt(form.projects, i, { bullets: e.target.value }) })} />
                  </Field>
                  <div>
                    <button type="button" className="btn btn-sm btn-danger"
                      onClick={() => set({ projects: removeAt(form.projects, i) })}>
                      Remove project
                    </button>
                  </div>
                </div>
              ))}
              <button type="button" className="btn btn-sm" style={{ marginTop: "0.75rem" }}
                onClick={() => set({ projects: [...form.projects, { name: "", tech: "", bullets: "" }] })}>
                Add a project
              </button>
            </div>

            <div>
              <div className="section-label">Work experience</div>
              <p className="hint" style={{ marginBottom: "0.5rem" }}>
                Only add real jobs or internships. Leave this empty if you have none yet.
              </p>
              {form.experience.map((x, i) => (
                <div className="sub-card stack" key={i}>
                  <div className="form-grid">
                    <Field label="Job title" htmlFor={`et${i}`}>
                      <input id={`et${i}`} className="input" value={x.title}
                        onChange={(e) => set({ experience: replaceAt(form.experience, i, { title: e.target.value }) })} />
                    </Field>
                    <Field label="Company" htmlFor={`ec${i}`}>
                      <input id={`ec${i}`} className="input" value={x.company}
                        onChange={(e) => set({ experience: replaceAt(form.experience, i, { company: e.target.value }) })} />
                    </Field>
                    <Field label="When" htmlFor={`ep${i}`} className="span-2">
                      <input id={`ep${i}`} className="input" placeholder="Jun 2026 - Present" value={x.period}
                        onChange={(e) => set({ experience: replaceAt(form.experience, i, { period: e.target.value }) })} />
                    </Field>
                  </div>
                  <Field label="What you did" htmlFor={`eb${i}`} hint="One point per line.">
                    <textarea id={`eb${i}`} className="textarea" value={x.bullets}
                      onChange={(e) => set({ experience: replaceAt(form.experience, i, { bullets: e.target.value }) })} />
                  </Field>
                  <div>
                    <button type="button" className="btn btn-sm btn-danger"
                      onClick={() => set({ experience: removeAt(form.experience, i) })}>
                      Remove
                    </button>
                  </div>
                </div>
              ))}
              <button type="button" className="btn btn-sm" style={{ marginTop: "0.75rem" }}
                onClick={() => set({ experience: [...form.experience, { title: "", company: "", period: "", bullets: "" }] })}>
                Add experience
              </button>
            </div>

            <div>
              <div className="section-label">Education</div>
              {form.education.map((x, i) => (
                <div className="sub-card stack" key={i}>
                  <div className="form-grid">
                    <Field label="Degree" htmlFor={`dd${i}`}>
                      <input id={`dd${i}`} className="input" value={x.degree}
                        onChange={(e) => set({ education: replaceAt(form.education, i, { degree: e.target.value }) })} />
                    </Field>
                    <Field label="School" htmlFor={`di${i}`}>
                      <input id={`di${i}`} className="input" value={x.institution}
                        onChange={(e) => set({ education: replaceAt(form.education, i, { institution: e.target.value }) })} />
                    </Field>
                    <Field label="Year (optional)" htmlFor={`dy${i}`}>
                      <input id={`dy${i}`} className="input" value={x.year}
                        onChange={(e) => set({ education: replaceAt(form.education, i, { year: e.target.value }) })} />
                    </Field>
                  </div>
                  <div>
                    <button type="button" className="btn btn-sm btn-danger"
                      onClick={() => set({ education: removeAt(form.education, i) })}>
                      Remove
                    </button>
                  </div>
                </div>
              ))}
              <button type="button" className="btn btn-sm" style={{ marginTop: "0.75rem" }}
                onClick={() => set({ education: [...form.education, { degree: "", institution: "", year: "" }] })}>
                Add education
              </button>
            </div>
          </div>
        </section>

        <div className="save-bar">
          <button type="submit" className="btn btn-primary" disabled={saving}>
            {saving ? "Saving..." : "Save profile"}
          </button>
          {saved && <span role="status" className="hint">Saved.</span>}
          <ErrorBanner message={error} />
        </div>
      </form>
    </div>
  );
}
