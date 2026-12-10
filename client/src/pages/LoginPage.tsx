import { SignIn } from '@clerk/react';

export const LoginPage = () => {
  return (
    <div className="flex flex-col items-center justify-center py-8">
      <div className="mb-6 text-center">
        <h1 className="text-2xl font-bold text-white">Sign in to VaultX</h1>
        <p className="mt-1 text-sm text-slate-400">
          Access your encrypted cloud workspace, folders, and shared files.
        </p>
      </div>
      <SignIn routing="path" path="/login" signUpUrl="/signup" fallbackRedirectUrl="/dashboard" />
    </div>
  );
};
