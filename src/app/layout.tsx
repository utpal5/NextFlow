import type { Metadata } from "next";
import { ClerkProvider } from "@clerk/nextjs";
import "@xyflow/react/dist/style.css";
import "@/styles/canvas.css";
import "@/styles/shell.css";

export const metadata: Metadata = {
  title: "Magica — Workflow Builder",
  description: "LLM workflow builder",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <ClerkProvider
      signInUrl="/sign-in"
      signUpUrl="/sign-up"
      // After auth, land on the dashboard (built in the next chunk).
      afterSignInUrl="/dashboard"
      afterSignUpUrl="/dashboard"
    >
      <html lang="en">
        <body style={{ margin: 0 }}>{children}</body>
      </html>
    </ClerkProvider>
  );
}
