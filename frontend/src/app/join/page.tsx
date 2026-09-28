"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { api } from "@/lib/api";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

/**
 * Student join landing: room code + Name/LRN, then route to the first assessment item.
 * Lightweight companion to the assess page so session context can be carried via query params.
 */
export default function JoinPage() {
  const router = useRouter();
  const [sessionCode, setSessionCode] = useState("");
  const [studentName, setStudentName] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const canSubmit = useMemo(
    () => sessionCode.trim().length >= 4 && studentName.trim().length >= 1 && !loading,
    [sessionCode, studentName, loading]
  );

  /** Validate the room code and navigate to the first item in sequence. */
  async function onJoin(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const quiz = await api.joinQuiz(sessionCode.trim().toUpperCase());
      const first = [...quiz.items].sort((a, b) => a.sequence_order - b.sequence_order)[0];
      if (!first) {
        throw new Error("This room has no items yet.");
      }
      const params = new URLSearchParams({
        session_id: quiz.session_id,
        session_code: quiz.session_code,
        student_name: studentName.trim(),
      });
      router.push(`/student/assess/${first.id}?${params.toString()}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not join quiz room.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <section className="animate-rise space-y-6">
      <div>
        <h1 className="font-display text-3xl font-semibold">Join quiz</h1>
        <p className="mt-2 text-[var(--mg-muted)]">
          Enter the room code from your teacher and your name or LRN. No account needed.
        </p>
      </div>

      {error && (
        <Alert variant="destructive">
          <AlertTitle>Join failed</AlertTitle>
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      <form onSubmit={onJoin} className="space-y-5">
        <div className="space-y-2">
          <Label htmlFor="session_code">Room code</Label>
          <Input
            id="session_code"
            value={sessionCode}
            onChange={(e) => setSessionCode(e.target.value.toUpperCase())}
            placeholder="MG-8492"
            autoComplete="off"
            required
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="student_name">Name / LRN</Label>
          <Input
            id="student_name"
            value={studentName}
            onChange={(e) => setStudentName(e.target.value)}
            placeholder="Mia Santos"
            required
          />
        </div>
        <Button type="submit" disabled={!canSubmit} size="lg">
          {loading ? "Checking room…" : "Continue to assessment"}
        </Button>
      </form>
    </section>
  );
}
