import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { Sprout, Lock, Mail, ArrowRight, Eye, EyeOff, Box, FlaskConical, Cpu } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { getErrorMessage } from '../services/api';
import { Button } from '../components/UI';

export default function LoginPage() {
  const { login } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const [submitting, setSubmitting] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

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
    setValue('email', email, { shouldValidate: true });
    setValue('password', password, { shouldValidate: true });
  };

  return (
    <div className="min-h-screen bg-[#F8FAF7] flex flex-col lg:flex-row">
      {/* Left Hero Panel */}
      <div className="lg:w-1/2 bg-[#166534] text-white p-8 sm:p-12 flex flex-col justify-between relative overflow-hidden">
        <div
          className="absolute inset-0 opacity-10 pointer-events-none"
          style={{
            backgroundImage:
              'radial-gradient(circle at 1px 1px, rgba(255,255,255,0.45) 1px, transparent 0)',
            backgroundSize: '26px 26px',
          }}
        />

        <div className="relative z-10">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-white/10 border border-white/15 flex items-center justify-center">
              <Sprout className="w-6 h-6 text-[#84CC16]" />
            </div>
            <div>
              <span className="text-xl font-bold tracking-tight block leading-none">AgriTwin AI</span>
              <span className="text-[11px] text-emerald-200 font-medium">Smart Agriculture Digital Twin</span>
            </div>
          </div>

          <h1 className="text-3xl sm:text-4xl font-bold mt-12 leading-tight tracking-tight max-w-xl">
            Virtual Precision Farming Powered by Real Telemetry & AI
          </h1>
          <p className="mt-4 text-emerald-100/90 text-sm sm:text-base max-w-lg leading-relaxed">
            Connect live soil sensors, interactive Three.js farm zones, TensorFlow.js crop predictions, and non-destructive What-If simulations in one unified MERN workspace.
          </p>
        </div>

        <div className="relative z-10 mt-10 grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
          <div className="bg-white/10 rounded-xl p-4 border border-white/10">
            <Box className="w-4 h-4 text-[#84CC16] mb-2" />
            <p className="font-semibold text-white">3D Digital Twin</p>
            <p className="text-emerald-100/80 mt-1">6 interactive sensor & risk overlay views</p>
          </div>
          <div className="bg-white/10 rounded-xl p-4 border border-white/10">
            <FlaskConical className="w-4 h-4 text-[#84CC16] mb-2" />
            <p className="font-semibold text-white">What-If Simulation Lab</p>
            <p className="text-emerald-100/80 mt-1">Test irrigation & climate shifts safely</p>
          </div>
          <div className="bg-white/10 rounded-xl p-4 border border-white/10">
            <Cpu className="w-4 h-4 text-[#84CC16] mb-2" />
            <p className="font-semibold text-white">TensorFlow.js & IoT</p>
            <p className="text-emerald-100/80 mt-1">Live MQTT, ESP32 & simulator sync</p>
          </div>
        </div>
      </div>

      {/* Right Login Card */}
      <div className="flex-1 flex items-center justify-center p-6 sm:p-12">
        <div className="w-full max-w-md bg-white rounded-2xl border border-slate-200/90 p-7 sm:p-8 shadow-soft">
          <h2 className="text-2xl font-bold text-[#1E293B] tracking-tight">Sign in to AgriTwin</h2>
          <p className="text-sm text-[#64748B] mt-1">Access your Farmer, Expert, or Admin workspace</p>

          <form onSubmit={handleSubmit(onSubmit)} className="mt-6 space-y-4">
            <div>
              <label className="block text-xs font-semibold text-[#1E293B] mb-1.5">Email Address</label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                <input
                  type="email"
                  placeholder="farmer@agritwin.ai"
                  className="w-full pl-9 pr-3 py-2.5 text-sm border border-slate-300 rounded-lg"
                  {...register('email', { required: 'Email is required' })}
                />
              </div>
              {errors.email && <p className="text-xs text-[#DC2626] mt-1">{errors.email.message}</p>}
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="block text-xs font-semibold text-[#1E293B]">Password</label>
                <Link to="/forgot-password" className="text-xs font-medium text-[#059669] hover:underline">
                  Forgot password?
                </Link>
              </div>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  placeholder="••••••••"
                  className="w-full pl-9 pr-10 py-2.5 text-sm border border-slate-300 rounded-lg"
                  {...register('password', { required: 'Password is required' })}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  className="absolute right-3 top-2.5 text-slate-400 hover:text-slate-600"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
              {errors.password && <p className="text-xs text-[#DC2626] mt-1">{errors.password.message}</p>}
            </div>

            <Button type="submit" loading={submitting} className="w-full py-2.5">
              Sign In <ArrowRight className="w-4 h-4" />
            </Button>
          </form>

          {/* Quick Demo Accounts */}
          <div className="mt-6 pt-5 border-t border-slate-100">
            <p className="text-[11px] font-semibold text-[#64748B] uppercase tracking-wider mb-2.5">
              Demo Credentials (Click to auto-fill)
            </p>
            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => fillDemo('farmer@agritwin.ai', 'Farmer@123')}
                className="px-2.5 py-2 text-left rounded-lg bg-emerald-50 text-[#166534] hover:bg-emerald-100 border border-emerald-200 transition-colors"
              >
                <span className="block text-xs font-semibold">Farmer</span>
                <span className="block text-[10px] opacity-75 truncate">farmer@agritwin.ai</span>
              </button>
              <button
                type="button"
                onClick={() => fillDemo('expert@agritwin.ai', 'Expert@123')}
                className="px-2.5 py-2 text-left rounded-lg bg-sky-50 text-sky-800 hover:bg-sky-100 border border-sky-200 transition-colors"
              >
                <span className="block text-xs font-semibold">Expert</span>
                <span className="block text-[10px] opacity-75 truncate">expert@agritwin.ai</span>
              </button>
              <button
                type="button"
                onClick={() => fillDemo('admin@agritwin.ai', 'Admin@123')}
                className="px-2.5 py-2 text-left rounded-lg bg-slate-100 text-slate-800 hover:bg-slate-200 border border-slate-200 transition-colors"
              >
                <span className="block text-xs font-semibold">Admin</span>
                <span className="block text-[10px] opacity-75 truncate">admin@agritwin.ai</span>
              </button>
            </div>
          </div>

          <p className="text-center text-xs text-[#64748B] mt-5">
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
