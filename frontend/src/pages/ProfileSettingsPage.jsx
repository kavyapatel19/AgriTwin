import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import api, { getErrorMessage } from '../services/api';
import { PageHeader, SectionCard, Button } from '../components/UI';

export default function ProfileSettingsPage() {
  const { user, setUser } = useAuth();
  const toast = useToast();

  const [profile, setProfile] = useState({
    name: user?.name || '',
    phone: user?.phone || '',
    location: user?.location || '',
    specialization: user?.specialization || '',
  });
  const [prefs, setPrefs] = useState(
    user?.notificationPreferences || {
      lowMoisture: true,
      highTemp: true,
      diseaseRisk: true,
      irrigationReminder: true,
      sensorOffline: true,
      weatherAlert: true,
    }
  );
  const [passwords, setPasswords] = useState({ currentPassword: '', newPassword: '' });
  const [saving, setSaving] = useState(false);

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await api.put('/auth/profile', { ...profile, notificationPreferences: prefs });
      setUser(res.data.data.user);
      localStorage.setItem('agritwin_user', JSON.stringify(res.data.data.user));
      toast.success('Profile & notification preferences saved');
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const handlePasswordChange = async (e) => {
    e.preventDefault();
    try {
      await api.put('/auth/change-password', passwords);
      setPasswords({ currentPassword: '', newPassword: '' });
      toast.success('Password updated');
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  return (
    <div>
      <PageHeader title="Profile & Settings" subtitle="Manage your account details, alert preferences, and security." />
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <SectionCard title="Account Profile & Alert Preferences">
          <form onSubmit={handleSaveProfile} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Full Name</label>
                <input
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  value={profile.name}
                  onChange={(e) => setProfile({ ...profile, name: e.target.value })}
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Phone</label>
                <input
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  value={profile.phone}
                  onChange={(e) => setProfile({ ...profile, phone: e.target.value })}
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Location</label>
              <input
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                value={profile.location}
                onChange={(e) => setProfile({ ...profile, location: e.target.value })}
              />
            </div>

            <div className="pt-2 border-t border-slate-100">
              <p className="text-xs font-semibold text-slate-700 mb-2">Alert Subscriptions</p>
              <div className="grid grid-cols-2 gap-2 text-xs">
                {Object.entries(prefs).map(([k, v]) => (
                  <label key={k} className="flex items-center gap-2 text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={Boolean(v)}
                      onChange={(e) => setPrefs({ ...prefs, [k]: e.target.checked })}
                      className="rounded text-[#166534]"
                    />
                    <span className="capitalize">{k.replace(/([A-Z])/g, ' $1')}</span>
                  </label>
                ))}
              </div>
            </div>

            <Button type="submit" loading={saving}>Save Changes</Button>
          </form>
        </SectionCard>

        <SectionCard title="Security & Password">
          <form onSubmit={handlePasswordChange} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Current Password</label>
              <input
                type="password"
                required
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                value={passwords.currentPassword}
                onChange={(e) => setPasswords({ ...passwords, currentPassword: e.target.value })}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">New Password</label>
              <input
                type="password"
                required
                minLength={6}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                value={passwords.newPassword}
                onChange={(e) => setPasswords({ ...passwords, newPassword: e.target.value })}
              />
            </div>
            <Button type="submit" variant="secondary">Update Password</Button>
          </form>
        </SectionCard>
      </div>
    </div>
  );
}
