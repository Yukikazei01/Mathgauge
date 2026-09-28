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
};

export { API_URL };
