import React, { useState, useEffect } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  Box,
  Tractor,
  Droplets,
  Sprout,
  Cpu,
  BrainCircuit,
  Microscope,
  FlaskConical,
  CloudSun,
  MessageSquareText,
  History,
  FileBarChart2,
  Bell,
  Settings,
  LogOut,
  Menu,
  X,
  ShieldCheck,
  Users,
  Stethoscope,
  Radio,
  Leaf,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useSocket } from '../context/SocketContext';
import api from '../services/api';

const NAV_BY_ROLE = {
  farmer: [
    { to: '/farmer', label: 'Dashboard', icon: LayoutDashboard, end: true },
    { to: '/farmer/digital-twin', label: '3D Digital Twin', icon: Box },
    { to: '/farmer/farms', label: 'Farms & Zones', icon: Tractor },
    { to: '/farmer/soil', label: 'Soil & Nutrients', icon: Leaf },
    { to: '/farmer/crops', label: 'Crops & Lifecycle', icon: Sprout },
    { to: '/farmer/irrigation', label: 'Smart Irrigation', icon: Droplets },
    { to: '/farmer/predictions', label: 'AI Prediction Center', icon: BrainCircuit },
    { to: '/farmer/disease-detection', label: 'Disease Detection', icon: Microscope },
    { to: '/farmer/simulations', label: 'What-If Simulation Lab', icon: FlaskConical },
    { to: '/farmer/weather', label: 'Weather Intelligence', icon: CloudSun },
    { to: '/farmer/assistant', label: 'AI Farming Assistant', icon: MessageSquareText },
    { to: '/farmer/replay', label: 'Historical Replay', icon: History },
    { to: '/farmer/sensors', label: 'Sensors & Simulator', icon: Cpu },
    { to: '/farmer/reports', label: 'Reports & Exports', icon: FileBarChart2 },
    { to: '/farmer/settings', label: 'Profile & Settings', icon: Settings },
  ],
  expert: [
    { to: '/expert', label: 'Expert Overview', icon: LayoutDashboard, end: true },
    { to: '/expert/farms', label: 'Assigned Farms', icon: Tractor },
    { to: '/expert/reviews', label: 'Reviews & Advice', icon: Stethoscope },
    { to: '/expert/settings', label: 'Profile & Settings', icon: Settings },
  ],
  admin: [
    { to: '/admin', label: 'Admin Overview', icon: LayoutDashboard, end: true },
    { to: '/admin/users', label: 'User Management', icon: Users },
    { to: '/admin/farms-sensors', label: 'Farms & Sensors', icon: Tractor },
    { to: '/admin/ai-crops', label: 'Crops & AI Models', icon: BrainCircuit },
    { to: '/admin/settings', label: 'Settings & Audit Logs', icon: ShieldCheck },
  ],
};

export default function DashboardLayout() {
  const { user, logout } = useAuth();
  const { socket, connected } = useSocket();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);

  const navItems = NAV_BY_ROLE[user?.role] || NAV_BY_ROLE.farmer;

  const fetchNotifications = async () => {
    try {
      const res = await api.get('/notifications');
      setNotifications(res.data.data.notifications || []);
      setUnreadCount(res.data.data.unreadCount || 0);
    } catch {
      // silent
    }
  };

  useEffect(() => {
    fetchNotifications();
  }, []);

  useEffect(() => {
    if (!socket) return;
    const handler = () => fetchNotifications();
    socket.on('notification:new', handler);
    return () => socket.off('notification:new', handler);
  }, [socket]);

  const handleMarkAllRead = async () => {
    await api.put('/notifications/read-all');
    fetchNotifications();
  };

  const handleMarkRead = async (id) => {
    await api.put(`/notifications/${id}/read`);
    fetchNotifications();
  };

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  return (
    <div className="min-h-screen flex bg-[#F8FAF7] text-[#1E293B]">
      {/* Mobile overlay */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-30 bg-slate-900/40 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 w-64 bg-white border-r border-slate-200 flex flex-col transition-transform duration-200 lg:static lg:translate-x-0 no-print ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="h-16 px-5 border-b border-slate-100 flex items-center justify-between">
          <Link to="/" className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#166534] flex items-center justify-center text-white shadow-sm">
              <Sprout className="w-5 h-5 text-[#84CC16]" />
            </div>
            <div>
              <span className="font-bold text-slate-900 tracking-tight block leading-none">AgriTwin AI</span>
              <span className="text-[11px] text-[#059669] font-medium">Digital Twin Platform</span>
            </div>
          </Link>
          <button onClick={() => setSidebarOpen(false)} className="lg:hidden p-1 text-slate-400">
            <X className="w-5 h-5" />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                onClick={() => setSidebarOpen(false)}
                className={({ isActive }) =>
                  `flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                    isActive
                      ? 'bg-[#166534] text-white shadow-sm'
                      : 'text-slate-600 hover:bg-emerald-50/70 hover:text-[#166534]'
                  }`
                }
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </NavLink>
            );
          })}
        </nav>

        <div className="p-3 border-t border-slate-100">
          <div className="flex items-center gap-2.5 px-2 py-2 rounded-lg bg-[#F8FAF7] border border-slate-200/70">
            <div className="w-8 h-8 rounded-full bg-[#166534] text-white flex items-center justify-center text-xs font-bold uppercase">
              {user?.name?.slice(0, 2) || 'AG'}
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-xs font-semibold text-slate-800 truncate">{user?.name}</p>
              <p className="text-[11px] text-slate-500 capitalize">{user?.role} Account</p>
            </div>
            <button
              onClick={handleLogout}
              title="Logout"
              className="p-1.5 text-slate-400 hover:text-red-600 rounded-md hover:bg-red-50"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Topbar */}
        <header className="h-16 bg-white border-b border-slate-200 px-4 sm:px-6 flex items-center justify-between sticky top-0 z-20 no-print">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden p-2 rounded-lg text-slate-600 hover:bg-slate-100"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="hidden sm:flex items-center gap-2 text-xs text-slate-500">
              <Radio className={`w-3.5 h-3.5 ${connected ? 'text-emerald-600' : 'text-slate-400'}`} />
              <span>{connected ? 'Real-time Digital Twin Socket Connected' : 'Connecting telemetry socket...'}</span>
            </div>
          </div>

          <div className="flex items-center gap-3">
            {user?.role === 'farmer' && (
              <Link
                to="/farmer/digital-twin"
                className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-50 text-[#166534] hover:bg-emerald-100 text-xs font-semibold border border-emerald-200"
              >
                <Box className="w-3.5 h-3.5" />
                Open 3D Twin
              </Link>
            )}

            {/* Notifications Dropdown */}
            <div className="relative">
              <button
                onClick={() => setNotifOpen((o) => !o)}
                className="relative p-2 rounded-lg text-slate-600 hover:bg-slate-100"
                aria-label="Notifications"
              >
                <Bell className="w-5 h-5" />
                {unreadCount > 0 && (
                  <span className="absolute top-1 right-1 min-w-[16px] h-4 px-1 rounded-full bg-[#DC2626] text-white text-[10px] font-bold flex items-center justify-center">
                    {unreadCount > 9 ? '9+' : unreadCount}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div className="absolute right-0 mt-2 w-80 sm:w-96 bg-white rounded-xl border border-slate-200 shadow-xl z-50 overflow-hidden">
                  <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between">
                    <span className="text-sm font-semibold text-slate-800">Alerts & Notifications</span>
                    <button onClick={handleMarkAllRead} className="text-xs text-[#059669] hover:underline font-medium">
                      Mark all read
                    </button>
                  </div>
                  <div className="max-h-80 overflow-y-auto divide-y divide-slate-100">
                    {notifications.length === 0 ? (
                      <p className="p-4 text-xs text-slate-500 text-center">No notifications yet.</p>
                    ) : (
                      notifications.slice(0, 10).map((n) => (
                        <div
                          key={n._id}
                          onClick={() => handleMarkRead(n._id)}
                          className={`p-3.5 cursor-pointer hover:bg-slate-50 ${!n.isRead ? 'bg-emerald-50/40' : ''}`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span
                              className={`text-[10px] font-bold uppercase px-1.5 py-0.5 rounded ${
                                n.severity === 'critical'
                                  ? 'bg-red-100 text-red-700'
                                  : n.severity === 'warning'
                                  ? 'bg-amber-100 text-amber-700'
                                  : 'bg-emerald-100 text-emerald-700'
                              }`}
                            >
                              {n.severity}
                            </span>
                            <span className="text-[11px] text-slate-400">
                              {new Date(n.createdAt).toLocaleDateString()}
                            </span>
                          </div>
                          <p className="text-xs font-semibold text-slate-800 mt-1">{n.title}</p>
                          <p className="text-xs text-slate-600 mt-0.5 line-clamp-2">{n.message}</p>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 max-w-[1600px] w-full mx-auto">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
