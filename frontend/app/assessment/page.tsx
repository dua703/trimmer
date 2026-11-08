import { redirect } from "next/navigation";
import { logout } from "../actions";
import {
  getGroomingAssessmentStatistics,
  getGroomingAssessments
} from "../lib/grooming-assessment";
import { GroomingAssessmentDashboard } from "./grooming-assessment-dashboard";

export default async function GroomingAssessmentPage() {
  const [assessments, statistics] = await Promise.all([
    getGroomingAssessments(),
    getGroomingAssessmentStatistics()
  ]);
  if (!assessments || !statistics) redirect("/");

  return (
    <main className="dashboard-shell">
      <header className="dashboard-nav">
        <p className="brand-name">Trimmer</p>
        <nav className="assessment-nav" aria-label="Dashboard navigation">
          <a className="secondary-button" href="/dashboard">Your profile</a>
          <form action={logout}><button className="secondary-button" type="submit">Sign out</button></form>
        </nav>
      </header>
      <GroomingAssessmentDashboard
        assessments={assessments}
        statistics={statistics}
      />
    </main>
  );
}
