import "server-only";

import { requireTeacherDemoAccess } from "./demo-access";
import type { ReviewEntry, TeacherService, TeacherSession } from "./contract";
import type { ReviewFilters } from "./review-contract";
import { learners, seededReviews, sessions } from "./fixtures";
import { getReviewSnapshot, originalReviewReasons, saveReview, teacherReviewHistory } from "./review-state";
import { buildResearchReport } from "./research-report";

export async function getTeacherService(path: string): Promise<TeacherService> {
  const access = await requireTeacherDemoAccess(path);
  if (access.workspace === "unavailable") throw new Error("The sample teacher service is unavailable.");

  const published = access.workspace === "sample" ? access.assessment.publishedSessions() : [];
  const profiles = new Map((access.workspace === "empty" ? [] : learners).map((learner) => [learner.id, learner]));
  for (const session of [...published].sort((a, b) => b.endedAt.localeCompare(a.endedAt))) {
    if (!profiles.has(session.learnerId)) profiles.set(session.learnerId, {
      id: session.learnerId, participantCode: session.participantCode, learnerGrade: session.learnerGrade,
    });
  }
  const roster = [...profiles.values()];
  const records = access.workspace === "empty" ? [] : [...sessions, ...published];
  const reviewKey = (sessionId: string, evidenceId: string) => `${sessionId}/${evidenceId}`;

  function sessionRows(): TeacherSession[] {
    return records.flatMap<TeacherSession>((session) => {
      const profile = profiles.get(session.learnerId);
      if (!profile) return [];
      return [{
        ...session,
        participantCode: profile.participantCode,
        items: session.items.map((item) => {
          const snapshot = getReviewSnapshot(access.reviews, reviewKey(session.id, item.id), item, session.topic, seededReviews[item.id]);
          return { ...item, review: snapshot.status, reviewReasons: originalReviewReasons(item.original), teacherReview: snapshot.review };
        }),
      }];
    }).sort((a, b) => b.endedAt.localeCompare(a.endedAt));
  }

  function reviewEntries(filters: ReviewFilters): ReviewEntry[] {
    return sessionRows().flatMap((session) => {
      if ((filters.sessionId && session.id !== filters.sessionId) ||
          (filters.topic && session.topic !== filters.topic) ||
          (filters.grade && session.learnerGrade !== filters.grade) ||
          (filters.mode && session.evaluationMode !== filters.mode)) return [];
      return session.items.flatMap((item) =>
        !filters.status || item.review === filters.status ? [{ session, item, position: item.position }] : []);
    });
  }

  function itemEntry(sessionId: string, evidenceId: string) {
    return reviewEntries({ sessionId }).find(({ item }) => item.id === evidenceId);
  }

  return {
    async getDashboard() {
      const sessions = sessionRows();
      return {
        completedSessions: sessions.filter((session) => session.status === "Completed").length,
        pendingResponses: reviewEntries({ status: "Pending review" }).length,
        learnersAssessed: new Set(sessions.filter((session) => session.placementHistory.length > 1).map((session) => session.participantCode)).size,
        recentSessions: sessions.slice(0, 5),
      };
    },
    async listLearners({ code, grade, topic }) {
      const matches = code?.trim().toUpperCase();
      const sessions = sessionRows();
      return roster.flatMap((learner) => {
        if ((matches && !learner.participantCode.includes(matches)) || (grade && learner.learnerGrade !== grade)) return [];
        const history = sessions.filter((session) => session.learnerId === learner.id);
        const assessedTopics = [...new Set(history.filter((session) => session.placementHistory.length > 1).map((session) => session.topic))];
        if (topic && !assessedTopics.includes(topic)) return [];
        return [{ ...learner, assessedTopics, sessionCount: history.length }];
      });
    },
    async getLearner(id) {
      const learner = profiles.get(id);
      return learner ? { learner, sessions: sessionRows().filter((session) => session.learnerId === id) } : null;
    },
    async getSession(id) {
      return sessionRows().find((session) => session.id === id) ?? null;
    },
    async listReviews(filters) {
      return reviewEntries(filters);
    },
    async getItemReview(sessionId, evidenceId) {
      const entry = itemEntry(sessionId, evidenceId);
      if (!entry) return null;
      return {
        ...entry,
        snapshot: getReviewSnapshot(access.reviews, reviewKey(sessionId, evidenceId), entry.item, entry.session.topic, seededReviews[evidenceId]),
      };
    },
    async saveItemReview(sessionId, evidenceId, input) {
      const entry = itemEntry(sessionId, evidenceId);
      if (!entry) return { status: "unavailable", message: "This response is unavailable in the current workspace." };
      return saveReview(access.reviews, reviewKey(sessionId, evidenceId), entry.item, entry.session.topic, seededReviews[evidenceId], input);
    },
    async getResearchReport(filters) {
      return buildResearchReport(sessionRows(), filters, (sessionId, responseId) =>
        teacherReviewHistory(access.reviews, reviewKey(sessionId, responseId), seededReviews[responseId]));
    },
  };
}
