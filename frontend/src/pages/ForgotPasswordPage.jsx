import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import api, { getErrorMessage } from '../services/api';
import { useToast } from '../context/ToastContext';
import { Button } from '../components/UI';

export default function ForgotPasswordPage() {
  const toast = useToast();
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [devToken, setDevToken] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await api.post('/auth/forgot-password', { email });
      toast.success(res.data.message);
      if (res.data.data?.devResetToken) setDevToken(res.data.data.devResetToken);
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F8FAF7] flex items-center justify-center p-6">
      <div className="w-full max-w-md bg-white rounded-2xl border border-slate-200 p-7 shadow-soft">
        <h1 className="text-xl font-bold text-slate-800">Reset Password</h1>
        <p className="text-xs text-slate-500 mt-1">Enter your registered email to receive a password reset token.</p>
        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
            className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
          />
          <Button type="submit" loading={loading} className="w-full">
            Request Reset Token
          </Button>
        </form>
        {devToken && (
          <div className="mt-4 p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-xs">
            <p className="font-semibold text-[#166534]">Development Reset Token:</p>
            <code className="block break-all mt-1 text-slate-700">{devToken}</code>
            <Link to={`/reset-password?token=${devToken}`} className="inline-block mt-2 text-[#059669] font-semibold underline">
              Proceed to Reset Password →
            </Link>
          </div>
        )}
        <p className="text-center text-xs text-slate-500 mt-5">
          <Link to="/login" className="text-[#166534] hover:underline">Back to Login</Link>
        </p>
      </div>
    </div>
  );
}
