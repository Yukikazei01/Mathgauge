/** Typed client for the MathGauge FastAPI (`/api/v1`) endpoints. */

const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://127.0.0.1:8756/api/v1";

export type Topic = {
  id: string;
  code: string;
  name: string;
  grade_level: number;
  description: string;
};

export type Learner = {
  id: string;
  display_name: string;
  grade_level: number;
  section: string;
  language_pref: string;
};

export type AssessmentItem = {
  id: string;
  topic_id: string;
  prompt_en: string;
  prompt_fil: string;
  answer_type: string;
  difficulty: number;
  topic_name?: string | null;
  topic_code?: string | null;
};

export type Submission = {
  id: string;
  learner_id: string;
  item_id: string;
  numerical_answer: string;
  explanation_text: string;
  language_detected: string;
  numerical_correct: boolean;
  numerical_score: number;
  reasoning_quality: number;
  reasoning_label: string;
  overall_score: number;
  tagged_misconceptions: Array<{
    code: string;
    label: string;
    similarity: number;
    remediation_hint?: string;
  }>;
  diagnostic_notes: string;
  created_at?: string;
};

export type CompetencyProfile = {
  id: string;
  learner_id: string;
  topic_id: string;
  attempts: number;
  avg_numerical_score: number;
  avg_reasoning_score: number;
  avg_overall_score: number;
  competency_level: string;
  common_misconceptions: Array<Record<string, unknown>>;
  recommendation: string;
  topic?: Topic | null;
  updated_at?: string;
};

export type Diagnostic = {
  learner_id: string;
  learner_name: string;
  grade_level: number;
  profiles: CompetencyProfile[];
  priority_topics: string[];
  teacher_summary: string;
};

/** Perform a JSON fetch against the API and surface error detail when present. */
async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${API_URL}${path}`, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...(init?.headers || {}),
    },
    cache: "no-store",
  });
  if (!res.ok) {
    let detail = res.statusText;
    try {
      const body = await res.json();
      detail = body.detail || body.error || detail;
    } catch {
      /* ignore non-JSON error bodies */
    }
    throw new Error(detail);
  }
  return res.json() as Promise<T>;
}

/** Convenience wrappers for each MathGauge REST resource used by the UI. */
export const api = {
  /** Health check for connectivity / AI / DB mode. */
  health: () => request<{ status: string; ai_mode: string; database: string }>("/health"),
  /** Curriculum topics. */
  topics: () => request<Topic[]>("/topics"),
  /** Public assessment items (no expected answers). */
  items: () => request<AssessmentItem[]>("/items"),
  /** Registered learners. */
  learners: () => request<Learner[]>("/learners"),
  /** Create a learner roster entry. */
  createLearner: (body: {
    display_name: string;
    grade_level: number;
    section?: string;
    language_pref?: string;
  }) =>
    request<Learner>("/learners", {
      method: "POST",
      body: JSON.stringify(body),
    }),
  /** Submit dual-input answer + explanation for diagnosis. */
  submit: (body: {
    learner_id: string;
    item_id: string;
    numerical_answer: string;
    explanation_text: string;
  }) =>
    request<Submission>("/submissions", {
      method: "POST",
      body: JSON.stringify(body),
    }),
  /** List submissions, optionally scoped to one learner. */
  submissions: (learnerId?: string) =>
    request<Submission[]>(`/submissions${learnerId ? `?learner_id=${learnerId}` : ""}`),
  /** Teacher diagnostic summary for one learner. */
  diagnostic: (learnerId: string) => request<Diagnostic>(`/learners/${learnerId}/diagnostic`),
  /** Topic competency profiles for one learner. */
  profiles: (learnerId: string) =>
    request<CompetencyProfile[]>(`/learners/${learnerId}/profiles`),
};

export { API_URL };
