import { SignUp } from '@clerk/react';

export const SignUpPage = () => {
  return (
    <div className="flex flex-col items-center justify-center py-8">
      <div className="mb-6 text-center">
        <h1 className="text-2xl font-bold text-white">Create your VaultX account</h1>
        <p className="mt-1 text-sm text-slate-400">
          Start with 5 GB of cloud storage synced with PostgreSQL quota management.
        </p>
      </div>
      <SignUp routing="path" path="/signup" signInUrl="/login" fallbackRedirectUrl="/dashboard" />
    </div>
  );
};
