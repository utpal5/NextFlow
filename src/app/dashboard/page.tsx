import { AppShell } from "@/components/shell/AppShell";
import { DashboardClient } from "@/components/dashboard/DashboardClient";

export default function DashboardPage() {
  return (
    <AppShell showAudioWidget={false}>
      <DashboardClient />
    </AppShell>
  );
}
