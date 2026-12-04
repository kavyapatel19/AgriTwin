import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { Sprout, Lock, Mail, ArrowRight } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { getErrorMessage } from '../services/api';
import { Button } from '../components/UI';

export default function LoginPage() {
  const { login } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const [submitting, setSubmitting] = useState(false);

  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors },
  } = useForm();

  const onSubmit = async (data) => {
    setSubmitting(true);
    try {
      const user = await login(data.email, data.password);
      toast.success(`Welcome back, ${user.name}`);
      navigate(`/${user.role}`);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Login failed'));
    } finally {
      setSubmitting(false);
    }
  };

  const fillDemo = (email, password) => {
    setValue('email', email);
    setValue('password', password);
  };

  return (
    <div className="min-h-screen bg-[#F8FAF7] flex flex-col lg:flex-row">
      {/* Left Hero Panel */}
      <div className="lg:w-1/2 bg-[#166534] text-white p-8 sm:p-12 flex flex-col justify-between">
        <div>
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-white/10 flex items-center justify-center">
              <Sprout className="w-6 h-6 text-[#84CC16]" />
            </div>
            <span className="text-xl font-bold tracking-tight">AgriTwin AI</span>
          </div>
          <h1 className="text-3xl sm:text-4xl font-bold mt-12 leading-tight">
            Intelligent Smart Agriculture Digital Twin Platform
          </h1>
          <p className="mt-4 text-emerald-100 text-sm sm:text-base max-w-lg leading-relaxed">
            Synchronize real-time soil telemetry, interactive 3D farm zones, TensorFlow.js crop predictions, smart irrigation schedules, and What-If virtual simulations in one unified MERN platform.
          </p>
        </div>

        <div className="mt-10 grid grid-cols-2 gap-3 text-xs">
          <div className="bg-white/10 rounded-xl p-4 border border-white/10">
            <p className="font-semibold text-[#84CC16]">3D Interactive Farm Twin</p>
            <p className="text-emerald-100 mt-1">Moisture, Health, Temperature, Irrigation & Risk overlays</p>
          </div>
          <div className="bg-white/10 rounded-xl p-4 border border-white/10">
            <p className="font-semibold text-[#84CC16]">What-If Simulation Lab</p>
            <p className="text-emerald-100 mt-1">Test irrigation, weather & fertilizer scenarios risk-free</p>
          </div>
        </div>
      </div>

      {/* Right Login Card */}
      <div className="flex-1 flex items-center justify-center p-6 sm:p-12">
        <div className="w-full max-w-md bg-white rounded-2xl border border-slate-200 p-7 shadow-soft">
          <h2 className="text-2xl font-bold text-slate-800">Sign in to AgriTwin</h2>
          <p className="text-sm text-slate-500 mt-1">Access your Farmer, Expert, or Admin workspace</p>

          <form onSubmit={handleSubmit(onSubmit)} className="mt-6 space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Email Address</label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                <input
                  type="email"
                  placeholder="farmer@agritwin.ai"
                  className="w-full pl-9 pr-3 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#059669]"
                  {...register('email', { required: 'Email is required' })}
                />
              </div>
              {errors.email && <p className="text-xs text-red-600 mt-1">{errors.email.message}</p>}
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="block text-xs font-semibold text-slate-700">Password</label>
                <Link to="/forgot-password" className="text-xs text-[#059669] hover:underline">
                  Forgot password?
                </Link>
              </div>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                <input
                  type="password"
                  placeholder="••••••••"
                  className="w-full pl-9 pr-3 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#059669]"
                  {...register('password', { required: 'Password is required' })}
                />
              </div>
              {errors.password && <p className="text-xs text-red-600 mt-1">{errors.password.message}</p>}
            </div>

            <Button type="submit" loading={submitting} className="w-full py-2.5">
              Sign In <ArrowRight className="w-4 h-4" />
            </Button>
          </form>

          {/* Quick Demo Accounts */}
          <div className="mt-6 pt-5 border-t border-slate-100">
            <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2.5">
              Demo Role Credentials (Click to fill)
            </p>
            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => fillDemo('farmer@agritwin.ai', 'Farmer@123')}
                className="px-2.5 py-2 text-xs font-medium rounded-lg bg-emerald-50 text-[#166534] hover:bg-emerald-100 border border-emerald-200"
              >
                Farmer
              </button>
              <button
                type="button"
                onClick={() => fillDemo('expert@agritwin.ai', 'Expert@123')}
                className="px-2.5 py-2 text-xs font-medium rounded-lg bg-sky-50 text-sky-700 hover:bg-sky-100 border border-sky-200"
              >
                Expert
              </button>
              <button
                type="button"
                onClick={() => fillDemo('admin@agritwin.ai', 'Admin@123')}
                className="px-2.5 py-2 text-xs font-medium rounded-lg bg-slate-100 text-slate-700 hover:bg-slate-200 border border-slate-200"
              >
                Admin
              </button>
            </div>
          </div>

          <p className="text-center text-xs text-slate-500 mt-5">
            New to AgriTwin AI?{' '}
            <Link to="/register" className="text-[#166534] font-semibold hover:underline">
              Create an account
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
