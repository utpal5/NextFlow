import { SignIn } from "@clerk/nextjs";

export default function SignInPage() {
  return (
    <div className="nf-auth">
      <div className="nf-auth__brand">Magica</div>
      <SignIn />
    </div>
  );
}
