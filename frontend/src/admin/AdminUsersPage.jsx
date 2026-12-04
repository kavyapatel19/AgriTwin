import React, { useState, useEffect, useCallback } from 'react';
import { Plus, Search, UserCheck, UserX } from 'lucide-react';
import api, { getErrorMessage } from '../services/api';
import { useToast } from '../context/ToastContext';
import { PageHeader, SectionCard, Button, Badge, Modal } from '../components/UI';

export default function AdminUsersPage() {
  const toast = useToast();
  const [users, setUsers] = useState([]);
  const [farms, setFarms] = useState([]);
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [assignModal, setAssignModal] = useState(null);
  const [assignedIds, setAssignedIds] = useState([]);
  const [form, setForm] = useState({ name: '', email: '', password: '', role: 'farmer', location: '', specialization: '' });

  const loadUsers = useCallback(async () => {
    try {
      const q = new URLSearchParams();
      if (search) q.append('search', search);
      if (roleFilter) q.append('role', roleFilter);
      const [uRes, fRes] = await Promise.all([api.get(`/admin/users?${q.toString()}`), api.get('/admin/farms')]);
      setUsers(uRes.data.data || []);
      setFarms(fRes.data.data?.farms || []);
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  }, [search, roleFilter, toast]);

  useEffect(() => {
    loadUsers();
  }, [loadUsers]);

  const handleCreateUser = async (e) => {
    e.preventDefault();
    try {
      await api.post('/admin/users', form);
      toast.success('User created');
      setModalOpen(false);
      setForm({ name: '', email: '', password: '', role: 'farmer', location: '', specialization: '' });
      loadUsers();
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  const toggleActive = async (user) => {
    try {
      await api.put(`/admin/users/${user._id}`, { isActive: !user.isActive });
      toast.success(`User ${!user.isActive ? 'activated' : 'deactivated'}`);
      loadUsers();
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  const saveExpertFarms = async () => {
    if (!assignModal) return;
    try {
      await api.put(`/admin/users/${assignModal._id}`, { assignedFarms: assignedIds });
      toast.success('Assigned farms updated for expert');
      setAssignModal(null);
      loadUsers();
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  return (
    <div>
      <PageHeader
        title="User Management"
        subtitle="Manage farmers, agriculture experts, and administrators."
        actions={<Button onClick={() => setModalOpen(true)}><Plus className="w-4 h-4" /> Create User</Button>}
      />

      <div className="bg-white rounded-xl border border-slate-200 p-3.5 mb-5 flex flex-wrap gap-3 shadow-card">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
          <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search by name or email..." className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-lg" />
        </div>
        <select value={roleFilter} onChange={(e) => setRoleFilter(e.target.value)} className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white">
          <option value="">All Roles</option>
          <option value="farmer">Farmers</option>
          <option value="expert">Experts</option>
          <option value="admin">Admins</option>
        </select>
      </div>

      <SectionCard title={`Users (${users.length})`}>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-slate-500 uppercase">
                <th className="py-2.5 pr-3">Name</th>
                <th className="py-2.5 pr-3">Email</th>
                <th className="py-2.5 pr-3">Role</th>
                <th className="py-2.5 pr-3">Location</th>
                <th className="py-2.5 pr-3">Status</th>
                <th className="py-2.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {users.map((u) => (
                <tr key={u._id} className="hover:bg-slate-50">
                  <td className="py-2.5 pr-3 font-semibold text-slate-800">{u.name}</td>
                  <td className="py-2.5 pr-3 text-slate-600">{u.email}</td>
                  <td className="py-2.5 pr-3 capitalize"><Badge variant="info">{u.role}</Badge></td>
                  <td className="py-2.5 pr-3 text-slate-500">{u.location || '-'}</td>
                  <td className="py-2.5 pr-3"><Badge variant={u.isActive ? 'success' : 'danger'}>{u.isActive ? 'Active' : 'Inactive'}</Badge></td>
                  <td className="py-2.5 text-right space-x-2">
                    {u.role === 'expert' && (
                      <button
                        onClick={() => {
                          setAssignModal(u);
                          setAssignedIds((u.assignedFarms || []).map((f) => f._id || f));
                        }}
                        className="text-[#166534] font-semibold hover:underline"
                      >
                        Assign Farms
                      </button>
                    )}
                    <button onClick={() => toggleActive(u)} className="inline-flex items-center gap-1 font-semibold text-slate-600 hover:text-slate-900">
                      {u.isActive ? <><UserX className="w-3.5 h-3.5 text-red-600" /> Deactivate</> : <><UserCheck className="w-3.5 h-3.5 text-emerald-600" /> Activate</>}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </SectionCard>

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Create New User">
        <form onSubmit={handleCreateUser} className="space-y-3">
          <input required placeholder="Full Name" className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          <input required type="email" placeholder="Email" className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
          <input required type="password" minLength={6} placeholder="Initial Password" className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
          <select className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white" value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })}>
            <option value="farmer">Farmer</option>
            <option value="expert">Agriculture Expert</option>
            <option value="admin">Admin</option>
          </select>
          <input placeholder="Location" className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg" value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} />
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>Cancel</Button>
            <Button type="submit">Create User</Button>
          </div>
        </form>
      </Modal>

      <Modal open={Boolean(assignModal)} onClose={() => setAssignModal(null)} title={`Assign Farms to ${assignModal?.name || ''}`}>
        <div className="space-y-2 max-h-64 overflow-y-auto">
          {farms.map((f) => (
            <label key={f._id} className="flex items-center gap-2.5 p-2 rounded-lg hover:bg-slate-50 cursor-pointer text-sm">
              <input
                type="checkbox"
                checked={assignedIds.includes(f._id)}
                onChange={(e) =>
                  setAssignedIds((prev) => (e.target.checked ? [...prev, f._id] : prev.filter((id) => id !== f._id)))
                }
              />
              <span>{f.name} ({f.location})</span>
            </label>
          ))}
        </div>
        <div className="flex justify-end gap-2 mt-4">
          <Button variant="outline" onClick={() => setAssignModal(null)}>Cancel</Button>
          <Button onClick={saveExpertFarms}>Save Assignments</Button>
        </div>
      </Modal>
    </div>
  );
}
