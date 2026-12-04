import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { Sprout } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { getErrorMessage } from '../services/api';
import { Button } from '../components/UI';

export default function RegisterPage() {
  const { register: registerUser } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const [submitting, setSubmitting] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm({ defaultValues: { role: 'farmer' } });

  const onSubmit = async (data) => {
    setSubmitting(true);
    try {
      const user = await registerUser(data);
      toast.success('Account created successfully');
      navigate(`/${user.role}`);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Registration failed'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F8FAF7] flex items-center justify-center p-6">
      <div className="w-full max-w-md bg-white rounded-2xl border border-slate-200 p-7 shadow-soft">
        <div className="flex items-center gap-2.5 mb-5">
          <div className="w-9 h-9 rounded-xl bg-[#166534] flex items-center justify-center">
            <Sprout className="w-5 h-5 text-[#84CC16]" />
          </div>
          <span className="font-bold text-slate-900">AgriTwin AI</span>
        </div>

        <h1 className="text-xl font-bold text-slate-800">Create your account</h1>
        <p className="text-xs text-slate-500 mt-1">Register as a Farmer or Agriculture Expert</p>

        <form onSubmit={handleSubmit(onSubmit)} className="mt-5 space-y-3.5">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Full Name</label>
            <input
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              {...register('name', { required: 'Name is required' })}
            />
            {errors.name && <p className="text-xs text-red-600 mt-1">{errors.name.message}</p>}
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Email</label>
            <input
              type="email"
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              {...register('email', { required: 'Email is required' })}
            />
            {errors.email && <p className="text-xs text-red-600 mt-1">{errors.email.message}</p>}
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Password (min 6 chars)</label>
            <input
              type="password"
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              {...register('password', { required: 'Password required', minLength: { value: 6, message: 'Minimum 6 characters' } })}
            />
            {errors.password && <p className="text-xs text-red-600 mt-1">{errors.password.message}</p>}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Role</label>
              <select className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white" {...register('role')}>
                <option value="farmer">Farmer</option>
                <option value="expert">Agriculture Expert</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Location</label>
              <input className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg" placeholder="City, State" {...register('location')} />
            </div>
          </div>

          <Button type="submit" loading={submitting} className="w-full py-2.5 mt-2">
            Create Account
          </Button>
        </form>

        <p className="text-center text-xs text-slate-500 mt-5">
          Already have an account?{' '}
          <Link to="/login" className="text-[#166534] font-semibold hover:underline">
            Sign in
          </Link>
        </p>
      </div>
    </div>
  );
}
