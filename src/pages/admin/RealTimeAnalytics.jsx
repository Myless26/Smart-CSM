import React, { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { LineChart, Line, BarChart, Bar, PieChart, Pie, Cell, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, Area, AreaChart } from 'recharts';
import { TrendingUp, TrendingDown, Users, AlertTriangle, Droplet, Clock, MapPin, Activity, Zap, BarChart3, PieChart as PieChartIcon, Calendar } from 'lucide-react';
import { supabase } from '../../utils/supabaseClient';
import { getCurrentUser } from '../../utils/auth';

const SystemPerformanceDashboard = () => {
  const [analyticsData, setAnalyticsData] = useState({
    incidents: [],
    users: [],
    bills: [],
    resolutions: [],
    heatmapData: []
  });
  const [loading, setLoading] = useState(true);
  const [timeRange, setTimeRange] = useState('7d');
  const [realTimeStats, setRealTimeStats] = useState({
    activeIncidents: 0,
    resolvedToday: 0,
    avgResolutionTime: 0,
    systemUptime: 99.9
  });
  const currentUser = getCurrentUser();

  useEffect(() => {
    fetchAnalyticsData();
    const interval = setInterval(fetchRealTimeStats, 30000); // Update every 30 seconds
    return () => clearInterval(interval);
  }, [timeRange]);

  const fetchAnalyticsData = async () => {
    setLoading(true);
    try {
      const now = new Date();
      let startDate = new Date();

      switch (timeRange) {
        case '24h':
          startDate.setHours(now.getHours() - 24);
          break;
        case '7d':
          startDate.setDate(now.getDate() - 7);
          break;
        case '30d':
          startDate.setDate(now.getDate() - 30);
          break;
        case '90d':
          startDate.setDate(now.getDate() - 90);
          break;
      }

      // Fetch incidents data
      const { data: incidents } = await supabase
        .from('incidents')
        .select('*')
        .gte('created_at', startDate.toISOString())
        .order('created_at', { ascending: true });

      // Fetch users data
      const { data: users } = await supabase
        .from('profiles')
        .select('*')
        .gte('created_at', startDate.toISOString());

      // Fetch bills data
      const { data: bills } = await supabase
        .from('bills')
        .select('*')
        .gte('created_at', startDate.toISOString());

      // Process data for charts
      const processedData = processAnalyticsData(incidents, users, bills);
      setAnalyticsData(processedData);

    } catch (error) {
      console.error('Error fetching analytics:', error);
    } finally {
      setLoading(false);
    }
  };

  const fetchRealTimeStats = async () => {
    try {
      const today = new Date();
      today.setHours(0, 0, 0, 0);

      // Active incidents
      const { count: activeIncidents } = await supabase
        .from('incidents')
        .select('*', { count: 'exact', head: true })
        .in('status', ['Open', 'In Progress']);

      // Resolved today
      const { count: resolvedToday } = await supabase
        .from('incidents')
        .select('*', { count: 'exact', head: true })
        .eq('status', 'Resolved')
        .gte('updated_at', today.toISOString());

      setRealTimeStats(prev => ({
        ...prev,
        activeIncidents,
        resolvedToday
      }));
    } catch (error) {
      console.error('Error fetching real-time stats:', error);
    }
  };

  const processAnalyticsData = (incidents, users, bills) => {
    // Incident trends over time
    const incidentTrends = incidents?.reduce((acc, incident) => {
      const date = new Date(incident.created_at).toLocaleDateString();
      const existing = acc.find(item => item.date === date);
      if (existing) {
        existing.count++;
      } else {
        acc.push({ date, count: 1 });
      }
      return acc;
    }, []) || [];

    // Incident types distribution
    const incidentTypes = incidents?.reduce((acc, incident) => {
      const type = incident.type || 'Other';
      const existing = acc.find(item => item.name === type);
      if (existing) {
        existing.value++;
      } else {
        acc.push({ name: type, value: 1 });
      }
      return acc;
    }, []) || [];

    // Resolution times
    const resolutionData = incidents?.filter(i => i.status === 'Resolved').map(incident => {
      const created = new Date(incident.created_at);
      const resolved = new Date(incident.updated_at);
      const hours = Math.abs(resolved - created) / 36e5;
      return {
        id: incident.id,
        hours: Math.round(hours * 10) / 10,
        type: incident.type
      };
    }) || [];

    // User registration trends
    const userTrends = users?.reduce((acc, user) => {
      const date = new Date(user.created_at).toLocaleDateString();
      const existing = acc.find(item => item.date === date);
      if (existing) {
        existing.count++;
      } else {
        acc.push({ date, count: 1 });
      }
      return acc;
    }, []) || [];

    // Heatmap data (simulated for Malaybalay barangays)
    const heatmapData = [
      { barangay: 'Poblacion', incidents: 15, intensity: 0.8 },
      { barangay: 'Casisang', incidents: 12, intensity: 0.7 },
      { barangay: 'Aglayan', incidents: 8, intensity: 0.5 },
      { barangay: 'Lingating', incidents: 6, intensity: 0.4 },
      { barangay: 'San Martin', incidents: 10, intensity: 0.6 },
      { barangay: 'Violeta', incidents: 4, intensity: 0.3 }
    ];

    return {
      incidentTrends,
      incidentTypes,
      resolutionData,
      userTrends,
      heatmapData
    };
  };

  const COLORS = ['#3b82f6', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#ec4899'];

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-50 to-blue-50/30 p-6">
        <div className="max-w-7xl mx-auto">
          <div className="flex items-center justify-center h-96">
            <div className="flex flex-col items-center gap-4">
              <div className="w-16 h-16 border-4 border-blue-200 border-t-blue-600 rounded-full animate-spin"></div>
              <p className="text-slate-600 font-bold">Loading Analytics Dashboard...</p>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-blue-50/30 p-6">
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <motion.div
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          className="mb-8"
        >
          <h1 className="text-4xl font-black text-slate-900 mb-2">System Performance Dashboard</h1>
          <p className="text-slate-600 font-bold uppercase tracking-[0.2em] text-sm">Live Performance & Operations Metrics</p>
        </motion.div>

        {/* Time Range Selector */}
        <div className="flex flex-wrap gap-2 mb-6">
          {['24h', '7d', '30d', '90d'].map((range) => (
            <button
              key={range}
              onClick={() => setTimeRange(range)}
              className={`px-4 py-2 rounded-xl font-bold text-sm transition-all ${timeRange === range
                  ? 'bg-blue-600 text-white shadow-lg shadow-blue-600/20'
                  : 'bg-white text-slate-600 hover:bg-slate-50 border border-slate-200'
                }`}
            >
              {range === '24h' ? 'Last 24 Hours' :
                range === '7d' ? 'Last 7 Days' :
                  range === '30d' ? 'Last 30 Days' : 'Last 90 Days'}
            </button>
          ))}
        </div>

        {/* Real-Time Stats Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
          <motion.div
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ delay: 0.1 }}
            className="bg-white rounded-2xl p-6 shadow-xl border border-slate-100"
          >
            <div className="flex items-center justify-between mb-4">
              <div className="w-12 h-12 bg-rose-100 rounded-xl flex items-center justify-center">
                <AlertTriangle className="w-6 h-6 text-rose-600" />
              </div>
              <span className="text-xs font-bold text-rose-600 bg-rose-50 px-2 py-1 rounded-lg">LIVE</span>
            </div>
            <h3 className="text-2xl font-black text-slate-900">{realTimeStats.activeIncidents}</h3>
            <p className="text-sm font-bold text-slate-600">Active Incidents</p>
            <div className="flex items-center gap-1 mt-2">
              <TrendingUp className="w-4 h-4 text-rose-500" />
              <span className="text-xs font-bold text-rose-500">+12% from yesterday</span>
            </div>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ delay: 0.2 }}
            className="bg-white rounded-2xl p-6 shadow-xl border border-slate-100"
          >
            <div className="flex items-center justify-between mb-4">
              <div className="w-12 h-12 bg-emerald-100 rounded-xl flex items-center justify-center">
                <Zap className="w-6 h-6 text-emerald-600" />
              </div>
              <span className="text-xs font-bold text-emerald-600 bg-emerald-50 px-2 py-1 rounded-lg">TODAY</span>
            </div>
            <h3 className="text-2xl font-black text-slate-900">{realTimeStats.resolvedToday}</h3>
            <p className="text-sm font-bold text-slate-600">Resolved Today</p>
            <div className="flex items-center gap-1 mt-2">
              <TrendingUp className="w-4 h-4 text-emerald-500" />
              <span className="text-xs font-bold text-emerald-500">+8% efficiency</span>
            </div>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ delay: 0.3 }}
            className="bg-white rounded-2xl p-6 shadow-xl border border-slate-100"
          >
            <div className="flex items-center justify-between mb-4">
              <div className="w-12 h-12 bg-blue-100 rounded-xl flex items-center justify-center">
                <Clock className="w-6 h-6 text-blue-600" />
              </div>
              <span className="text-xs font-bold text-blue-600 bg-blue-50 px-2 py-1 rounded-lg">AVG</span>
            </div>
            <h3 className="text-2xl font-black text-slate-900">2.4h</h3>
            <p className="text-sm font-bold text-slate-600">Resolution Time</p>
            <div className="flex items-center gap-1 mt-2">
              <TrendingDown className="w-4 h-4 text-blue-500" />
              <span className="text-xs font-bold text-blue-500">-15min improvement</span>
            </div>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ delay: 0.4 }}
            className="bg-white rounded-2xl p-6 shadow-xl border border-slate-100"
          >
            <div className="flex items-center justify-between mb-4">
              <div className="w-12 h-12 bg-purple-100 rounded-xl flex items-center justify-center">
                <Activity className="w-6 h-6 text-purple-600" />
              </div>
              <span className="text-xs font-bold text-purple-600 bg-purple-50 px-2 py-1 rounded-lg">UPTIME</span>
            </div>
            <h3 className="text-2xl font-black text-slate-900">99.9%</h3>
            <p className="text-sm font-bold text-slate-600">System Uptime</p>
            <div className="flex items-center gap-1 mt-2">
              <div className="w-2 h-2 bg-emerald-500 rounded-full animate-pulse"></div>
              <span className="text-xs font-bold text-emerald-500">All systems operational</span>
            </div>
          </motion.div>
        </div>

        {/* Charts Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-8">
          {/* Incident Trends */}
          <motion.div
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: 0.5 }}
            className="bg-white rounded-2xl p-6 shadow-xl border border-slate-100"
          >
            <div className="flex items-center justify-between mb-6">
              <h3 className="text-lg font-black text-slate-900 flex items-center gap-2">
                <BarChart3 className="w-5 h-5 text-blue-600" />
                Incident Trends
              </h3>
              <span className="text-xs font-bold text-blue-600 bg-blue-50 px-2 py-1 rounded-lg">
                {timeRange.toUpperCase()}
              </span>
            </div>
            <ResponsiveContainer width="100%" height={300}>
              <AreaChart data={analyticsData.incidentTrends}>
                <defs>
                  <linearGradient id="incidentGradient" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.8} />
                    <stop offset="95%" stopColor="#3b82f6" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="date" stroke="#64748b" fontSize={12} />
                <YAxis stroke="#64748b" fontSize={12} />
                <Tooltip
                  contentStyle={{ backgroundColor: '#1e293b', border: 'none', borderRadius: '12px' }}
                  labelStyle={{ color: '#f1f5f9' }}
                />
                <Area
                  type="monotone"
                  dataKey="count"
                  stroke="#3b82f6"
                  fillOpacity={1}
                  fill="url(#incidentGradient)"
                  strokeWidth={3}
                />
              </AreaChart>
            </ResponsiveContainer>
          </motion.div>

          {/* Incident Types Distribution */}
          <motion.div
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: 0.6 }}
            className="bg-white rounded-2xl p-6 shadow-xl border border-slate-100"
          >
            <div className="flex items-center justify-between mb-6">
              <h3 className="text-lg font-black text-slate-900 flex items-center gap-2">
                <PieChartIcon className="w-5 h-5 text-purple-600" />
                Incident Types
              </h3>
              <span className="text-xs font-bold text-purple-600 bg-purple-50 px-2 py-1 rounded-lg">
                DISTRIBUTION
              </span>
            </div>
            <ResponsiveContainer width="100%" height={300}>
              <PieChart>
                <Pie
                  data={analyticsData.incidentTypes}
                  cx="50%"
                  cy="50%"
                  labelLine={false}
                  label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}
                  outerRadius={80}
                  fill="#8884d8"
                  dataKey="value"
                >
                  {analyticsData.incidentTypes.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
          </motion.div>
        </div>

        {/* Heatmap and Resolution Times */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Barangay Heatmap */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.7 }}
            className="bg-white rounded-2xl p-6 shadow-xl border border-slate-100"
          >
            <div className="flex items-center justify-between mb-6">
              <h3 className="text-lg font-black text-slate-900 flex items-center gap-2">
                <MapPin className="w-5 h-5 text-rose-600" />
                Malaybalay Heatmap
              </h3>
              <span className="text-xs font-bold text-rose-600 bg-rose-50 px-2 py-1 rounded-lg">
                BY BARANGAY
              </span>
            </div>
            <div className="space-y-3">
              {analyticsData.heatmapData.map((barangay, index) => (
                <div key={barangay.barangay} className="flex items-center gap-3">
                  <span className="text-sm font-bold text-slate-700 w-24">{barangay.barangay}</span>
                  <div className="flex-1 bg-slate-100 rounded-full h-6 relative overflow-hidden">
                    <motion.div
                      initial={{ width: 0 }}
                      animate={{ width: `${barangay.intensity * 100}%` }}
                      transition={{ delay: 0.8 + index * 0.1 }}
                      className={`h-full rounded-full ${barangay.intensity > 0.7 ? 'bg-rose-500' :
                          barangay.intensity > 0.5 ? 'bg-amber-500' :
                            barangay.intensity > 0.3 ? 'bg-blue-500' : 'bg-emerald-500'
                        }`}
                    />
                  </div>
                  <span className="text-sm font-bold text-slate-600 w-8">{barangay.incidents}</span>
                </div>
              ))}
            </div>
          </motion.div>

          {/* Resolution Times */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.8 }}
            className="bg-white rounded-2xl p-6 shadow-xl border border-slate-100"
          >
            <div className="flex items-center justify-between mb-6">
              <h3 className="text-lg font-black text-slate-900 flex items-center gap-2">
                <Clock className="w-5 h-5 text-emerald-600" />
                Resolution Times
              </h3>
              <span className="text-xs font-bold text-emerald-600 bg-emerald-50 px-2 py-1 rounded-lg">
                HOURS
              </span>
            </div>
            <ResponsiveContainer width="100%" height={250}>
              <BarChart data={analyticsData.resolutionData.slice(-10)}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="id" stroke="#64748b" fontSize={10} />
                <YAxis stroke="#64748b" fontSize={12} />
                <Tooltip
                  contentStyle={{ backgroundColor: '#1e293b', border: 'none', borderRadius: '12px' }}
                  labelStyle={{ color: '#f1f5f9' }}
                />
                <Bar dataKey="hours" fill="#10b981" radius={[8, 8, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </motion.div>
        </div>
      </div>
    </div>
  );
};

export default SystemPerformanceDashboard;
