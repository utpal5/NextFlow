import { SignUp } from "@clerk/nextjs";

export default function SignUpPage() {
  return (
    <div className="nf-auth">
      <div className="nf-auth__brand">Magica</div>
      <SignUp />
    </div>
  );
}
