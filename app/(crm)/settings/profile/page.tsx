// app/(crm)/settings/profile/page.tsx
import { redirect } from "next/navigation";

export default function SettingsProfileRedirectPage() {
  redirect("/profile");
}
