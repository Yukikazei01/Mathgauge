import { BookOpen, LayoutDashboard } from "lucide-react";
import { ActionLink, Card, EntryHeader } from "@/components/workspace";

export default function LandingPage() {
  return (
    <>
      <EntryHeader />
      <main id="main-content" tabIndex={-1} className="landing">
        <div className="landing-intro">
          <p className="scope-label">Grades 5 &amp; 6 · Mathematics</p>
          <h1>See how learners<br className="landing-break" /> think through math.</h1>
          <p>MathGauge helps students show their reasoning and teachers decide what to teach next.</p>
        </div>
        <div className="entry-grid">
          <Card className="entry-card entry-card-student">
            <span className="entry-icon"><BookOpen size={23} aria-hidden="true" /></span>
            <div>
              <h2>For students</h2>
              <p>Start with a participant code, solve math problems, and explain how you got your answers.</p>
            </div>
            <ActionLink href="/student/onboarding">Start assessment</ActionLink>
          </Card>
          <Card className="entry-card entry-card-teacher">
            <span className="entry-icon entry-icon-teal"><LayoutDashboard size={23} aria-hidden="true" /></span>
            <div>
              <h2>For teachers</h2>
              <p>Review student responses and see which math topics need more practice.</p>
            </div>
            <ActionLink href="/teacher/login" secondary>Teacher sign in</ActionLink>
          </Card>
        </div>
        <p className="landing-note">Demo · Sample data only</p>
      </main>
    </>
  );
}
