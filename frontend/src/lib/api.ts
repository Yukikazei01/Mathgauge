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
      /* ignore */
    }
    throw new Error(detail);
  }
  return res.json() as Promise<T>;
}

export const api = {
  health: () => request<{ status: string; ai_mode: string; database: string }>("/health"),
  topics: () => request<Topic[]>("/topics"),
  items: () => request<AssessmentItem[]>("/items"),
  learners: () => request<Learner[]>("/learners"),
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
  submissions: (learnerId?: string) =>
    request<Submission[]>(`/submissions${learnerId ? `?learner_id=${learnerId}` : ""}`),
  diagnostic: (learnerId: string) => request<Diagnostic>(`/learners/${learnerId}/diagnostic`),
  profiles: (learnerId: string) =>
    request<CompetencyProfile[]>(`/learners/${learnerId}/profiles`),
};

export { API_URL };
