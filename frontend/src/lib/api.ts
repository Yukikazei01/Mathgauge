/** Typed client for MathGauge FastAPI (`/api/v1`). */

const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://127.0.0.1:8000/api/v1";

export type QuizItemPublic = {
  id: string;
  grade_level: number;
  topic: string;
  prompt: string;
  sequence_order: number;
};

export type QuizJoinResponse = {
  session_id: string;
  session_code: string;
  selected_topics: string[];
  is_active: boolean;
  created_at: string;
  items: QuizItemPublic[];
};

export type StudentSubmissionCreate = {
  session_id: string;
  student_name: string;
  item_id: string;
  student_numerical: string;
  student_explanation: string;
};

export type StudentSubmissionResponse = {
  id: string;
  session_id: string;
  student_name: string;
  item_id: string;
  student_numerical: string;
  is_num_correct: boolean;
  student_explanation: string;
  reasoning_label: string | null;
  misconception_id: string | null;
  timestamp: string;
};

export type TopicCompetency = {
  topic: string;
  responses_considered: number;
  num_correct_rate: number;
  avg_reasoning_score: number;
  competency_level: string;
  misconception_codes: string[];
  recurring_misconception_codes: string[];
  recommendations: string[];
};

export type FlaggedExcerpt = {
  response_id: string;
  topic: string;
  explanation: string;
  reasoning_label: string | null;
  misconception_code: string | null;
  misconception_description: string | null;
  is_num_correct: boolean;
};

export type StudentDiagnostic = {
  student_id: string;
  window_n: number;
  total_responses_in_window: number;
  topics: TopicCompetency[];
  priority_topics: string[];
  teacher_summary: string;
  flagged_excerpts: FlaggedExcerpt[];
};

export type ClassDashboard = {
  window_n: number;
  student_count: number;
  students: Array<{
    student_id: string;
    response_count: number;
    dominant_level: string;
    priority_topics: string[];
  }>;
  topic_breakdown: Array<{
    topic: string;
    mastered: number;
    developing: number;
    remedial: number;
  }>;
  misconception_frequency: Array<{
    code: string;
    description: string;
    count: number;
  }>;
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
      /* ignore non-JSON bodies */
    }
    throw new Error(typeof detail === "string" ? detail : "Request failed");
  }
  return res.json() as Promise<T>;
}

export const api = {
  /** Public join: session details + prompts without solution keys. */
  joinQuiz: (sessionCode: string) =>
    request<QuizJoinResponse>(`/quizzes/join/${encodeURIComponent(sessionCode)}`),

  /** Dual-input assessment submit (numerical + English explanation + AI pipeline). */
  submitAssessment: (body: StudentSubmissionCreate) =>
    request<StudentSubmissionResponse>("/assessments/submit", {
      method: "POST",
      body: JSON.stringify(body),
    }),

  /** Class-wide competency summary for the teacher dashboard. */
  classDashboard: () => request<ClassDashboard>("/teachers/dashboard"),

  /** Per-learner diagnostic drill-down (Name/LRN as student_id). */
  studentDashboard: (studentId: string) =>
    request<StudentDiagnostic>(`/teachers/dashboard/${encodeURIComponent(studentId)}`),
};

export { API_URL };
