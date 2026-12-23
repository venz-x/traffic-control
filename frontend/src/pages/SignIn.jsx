import AuthLayout from '../components/AuthLayout';
import AuthForm from '../components/AuthForm';

export default function SignIn() {
  return (
    <AuthLayout>
      <AuthForm mode="signin" />
    </AuthLayout>
  );
}
