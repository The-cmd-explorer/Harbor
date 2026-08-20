import AuthLayout from "@/components/AuthLayout";
import AuthForm from "@/components/AuthForm";

export const metadata = { title: "Create account — Harbor" };

export default function SignupPage() {
  return (
    <AuthLayout>
      <AuthForm mode="signup" />
    </AuthLayout>
  );
}
