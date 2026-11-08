import { redirect } from "next/navigation";
import { logout } from "../actions";
import { getAssessments, getProfile } from "../lib/profile";
import { ProfileManager } from "./profile-manager";

export default async function DashboardPage() {
  const [profileResponse, assessments] = await Promise.all([getProfile(), getAssessments()]);
  if (!profileResponse?.profile) redirect("/");
  const user = profileResponse.profile;

  return (
    <main className="dashboard-shell">
      <header className="dashboard-nav">
        <p className="brand-name">Trimmer</p>
        <nav className="assessment-nav" aria-label="Dashboard navigation">
          <a className="secondary-button" href="/assessment">Grooming assessment</a>
          <form action={logout}><button className="secondary-button" type="submit">Sign out</button></form>
        </nav>
      </header>
      <p className="dashboard-welcome">Welcome, {user.firstName} · Signed in with {user.authProvider}</p>
      <ProfileManager profile={user} assessments={assessments} />
    </main>
  );
}
