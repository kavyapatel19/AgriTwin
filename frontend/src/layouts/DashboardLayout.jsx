import React, { useState, useEffect, useRef } from 'react';
import { Link, NavLink, Outlet, useNavigate, useLocation } from 'react-router-dom';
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
  ChevronRight,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useSocket } from '../context/SocketContext';
import api from '../services/api';

const NAV_SECTIONS_BY_ROLE = {
  farmer: [
    {
      section: 'Core Twin',
      items: [
        { to: '/farmer', label: 'Dashboard', icon: LayoutDashboard, end: true },
        { to: '/farmer/digital-twin', label: '3D Digital Twin', icon: Box },
        { to: '/farmer/replay', label: 'Historical Replay', icon: History },
      ],
    },
    {
      section: 'Field Operations',
      items: [
        { to: '/farmer/farms', label: 'Farms & Zones', icon: Tractor },
        { to: '/farmer/soil', label: 'Soil & Nutrients', icon: Leaf },
        { to: '/farmer/crops', label: 'Crops & Lifecycle', icon: Sprout },
        { to: '/farmer/irrigation', label: 'Smart Irrigation', icon: Droplets },
        { to: '/farmer/sensors', label: 'Sensors & Simulator', icon: Cpu },
      ],
    },
    {
      section: 'AI & Simulation',
      items: [
        { to: '/farmer/predictions', label: 'AI Prediction Center', icon: BrainCircuit },
        { to: '/farmer/simulations', label: 'What-If Simulation Lab', icon: FlaskConical },
        { to: '/farmer/disease-detection', label: 'Disease Detection', icon: Microscope },
        { to: '/farmer/assistant', label: 'AI Farming Assistant', icon: MessageSquareText },
      ],
    },
    {
      section: 'Intelligence & System',
      items: [
        { to: '/farmer/weather', label: 'Weather Intelligence', icon: CloudSun },
        { to: '/farmer/reports', label: 'Reports & Exports', icon: FileBarChart2 },
        { to: '/farmer/settings', label: 'Profile & Settings', icon: Settings },
      ],
    },
  ],
  expert: [
    {
      section: 'Agronomist Workspace',
      items: [
        { to: '/expert', label: 'Expert Overview', icon: LayoutDashboard, end: true },
        { to: '/expert/farms', label: 'Assigned Farms', icon: Tractor },
        { to: '/expert/reviews', label: 'Reviews & Advice', icon: Stethoscope },
        { to: '/expert/settings', label: 'Profile & Settings', icon: Settings },
      ],
    },
  ],
  admin: [
    {
      section: 'Administration',
      items: [
        { to: '/admin', label: 'Admin Overview', icon: LayoutDashboard, end: true },
        { to: '/admin/users', label: 'User Management', icon: Users },
        { to: '/admin/farms-sensors', label: 'Farms & Sensors', icon: Tractor },
        { to: '/admin/ai-crops', label: 'Crops & AI Models', icon: BrainCircuit },
        { to: '/admin/settings', label: 'Settings & Audit Logs', icon: ShieldCheck },
      ],
    },
  ],
};

export default function DashboardLayout() {
  const { user, logout } = useAuth();
  const { socket, connected } = useSocket();
  const navigate = useNavigate();
  const location = useLocation();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const notifRef = useRef(null);

  const navSections = NAV_SECTIONS_BY_ROLE[user?.role] || NAV_SECTIONS_BY_ROLE.farmer;
  const allNavItems = navSections.flatMap((s) => s.items);
  const activeRouteItem =
    allNavItems.find((item) => (item.end ? location.pathname === item.to : location.pathname.startsWith(item.to))) ||
    allNavItems[0];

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

  useEffect(() => {
    if (!notifOpen) return undefined;
    const handleClickOutside = (e) => {
      if (notifRef.current && !notifRef.current.contains(e.target)) {
        setNotifOpen(false);
      }
    };
    const handleEsc = (e) => {
      if (e.key === 'Escape') setNotifOpen(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    window.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      window.removeEventListener('keydown', handleEsc);
    };
  }, [notifOpen]);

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
          className="fixed inset-0 z-30 bg-slate-900/40 backdrop-blur-[1px] lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 w-64 bg-white border-r border-slate-200/90 flex flex-col transition-transform duration-200 lg:static lg:translate-x-0 no-print ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="h-16 px-5 border-b border-slate-100 flex items-center justify-between">
          <Link to="/" className="flex items-center gap-2.5 group">
            <div className="w-9 h-9 rounded-xl bg-[#166534] flex items-center justify-center text-white shadow-sm group-hover:bg-[#14532d] transition-colors">
              <Sprout className="w-5 h-5 text-[#84CC16]" />
            </div>
            <div>
              <span className="font-bold text-[#1E293B] tracking-tight block leading-none">AgriTwin AI</span>
              <span className="text-[11px] text-[#059669] font-medium">Digital Twin Platform</span>
            </div>
          </Link>
          <button
            onClick={() => setSidebarOpen(false)}
            className="lg:hidden p-1.5 rounded-lg text-slate-400 hover:bg-slate-100"
            aria-label="Close sidebar"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
          {navSections.map((group) => (
            <div key={group.section}>
              <p className="px-3 mb-1.5 text-[10px] font-bold uppercase tracking-widest text-[#64748B]/80">
                {group.section}
              </p>
              <div className="space-y-0.5">
                {group.items.map((item) => {
                  const Icon = item.icon;
                  return (
                    <NavLink
                      key={item.to}
                      to={item.to}
                      end={item.end}
                      onClick={() => setSidebarOpen(false)}
                      className={({ isActive }) =>
                        `flex items-center gap-3 px-3 py-2 rounded-lg text-[13px] font-medium transition-all ${
                          isActive
                            ? 'bg-[#166534] text-white shadow-sm'
                            : 'text-slate-600 hover:bg-emerald-50/80 hover:text-[#166534]'
                        }`
                      }
                    >
                      <Icon className="w-4 h-4 shrink-0" />
                      <span className="truncate">{item.label}</span>
                    </NavLink>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>

        <div className="p-3 border-t border-slate-100">
          <div className="flex items-center gap-2.5 px-2.5 py-2.5 rounded-xl bg-[#F8FAF7] border border-slate-200/80">
            <div className="w-8 h-8 rounded-full bg-[#166534] text-white flex items-center justify-center text-xs font-bold uppercase shrink-0">
              {user?.name?.slice(0, 2) || 'AG'}
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-xs font-semibold text-[#1E293B] truncate">{user?.name}</p>
              <p className="text-[11px] text-[#64748B] capitalize">{user?.role} Account</p>
            </div>
            <button
              onClick={handleLogout}
              title="Sign out"
              className="p-1.5 text-slate-400 hover:text-[#DC2626] rounded-lg hover:bg-red-50 transition-colors"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Topbar */}
        <header className="h-16 bg-white/95 backdrop-blur-sm border-b border-slate-200/90 px-4 sm:px-6 flex items-center justify-between sticky top-0 z-20 no-print">
          <div className="flex items-center gap-3 min-w-0">
            <button
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden p-2 rounded-lg text-slate-600 hover:bg-slate-100"
              aria-label="Open menu"
            >
              <Menu className="w-5 h-5" />
            </button>

            <div className="hidden sm:flex items-center gap-2 text-xs">
              <span className="font-semibold text-[#166534] capitalize">{user?.role}</span>
              <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
              <span className="font-medium text-[#1E293B]">{activeRouteItem?.label || 'Workspace'}</span>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="hidden md:flex items-center gap-2 px-2.5 py-1 rounded-full bg-slate-50 border border-slate-200 text-[11px] text-[#64748B]">
              <span className={`w-2 h-2 rounded-full ${connected ? 'bg-[#059669]' : 'bg-amber-400'}`} />
              <Radio className={`w-3.5 h-3.5 ${connected ? 'text-[#059669]' : 'text-slate-400'}`} />
              <span>{connected ? 'Telemetry Live' : 'Reconnecting'}</span>
            </div>

            {user?.role === 'farmer' && (
              <Link
                to="/farmer/digital-twin"
                className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-50 text-[#166534] hover:bg-emerald-100 text-xs font-semibold border border-emerald-200 transition-colors"
              >
                <Box className="w-3.5 h-3.5" />
                3D Twin View
              </Link>
            )}

            {/* Notifications Dropdown */}
            <div className="relative" ref={notifRef}>
              <button
                onClick={() => setNotifOpen((o) => !o)}
                className="relative p-2 rounded-lg text-slate-600 hover:bg-slate-100 transition-colors"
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
                  <div className="px-4 py-3 border-b border-slate-100 bg-slate-50/70 flex items-center justify-between">
                    <div>
                      <span className="text-sm font-semibold text-[#1E293B]">Alerts & Notifications</span>
                      {unreadCount > 0 && (
                        <span className="ml-2 text-[11px] text-[#64748B]">({unreadCount} unread)</span>
                      )}
                    </div>
                    <button onClick={handleMarkAllRead} className="text-xs text-[#059669] hover:underline font-semibold">
                      Mark all read
                    </button>
                  </div>
                  <div className="max-h-80 overflow-y-auto divide-y divide-slate-100">
                    {notifications.length === 0 ? (
                      <p className="p-6 text-xs text-[#64748B] text-center">No notifications yet. All systems nominal.</p>
                    ) : (
                      notifications.slice(0, 10).map((n) => (
                        <div
                          key={n._id}
                          onClick={() => handleMarkRead(n._id)}
                          className={`p-3.5 cursor-pointer hover:bg-slate-50 transition-colors ${!n.isRead ? 'bg-emerald-50/40' : ''}`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span
                              className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded-full ${
                                n.severity === 'critical'
                                  ? 'bg-red-100 text-[#DC2626]'
                                  : n.severity === 'warning'
                                  ? 'bg-amber-100 text-amber-800'
                                  : 'bg-emerald-100 text-[#166534]'
                              }`}
                            >
                              {n.severity}
                            </span>
                            <span className="text-[11px] text-slate-400">
                              {new Date(n.createdAt).toLocaleDateString()}
                            </span>
                          </div>
                          <p className="text-xs font-semibold text-[#1E293B] mt-1.5">{n.title}</p>
                          <p className="text-xs text-[#64748B] mt-0.5 line-clamp-2">{n.message}</p>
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
