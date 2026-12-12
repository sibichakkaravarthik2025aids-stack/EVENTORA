import { useEffect, useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import api from '../api';
import { useAuth } from '../context/AuthContext';

function ChartPanel({ title, children }) {
  return <div className="panel chart-panel"><h2>{title}</h2>{children}</div>;
}

export default function AnalyticsDashboard() {
  const { user } = useAuth();
  const [data, setData] = useState(null);
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  const endpoint = useMemo(() => user?.role === 'admin' ? '/analytics/admin' : '/analytics/organizer', [user]);

  const load = () => {
    setLoading(true);
    setError('');
    api.get(endpoint, { params: { from, to } })
      .then(({ data: response }) => setData(response))
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  };

  useEffect(load, [endpoint]);

  if (loading) return <section className="section page-section"><div className="page-loader">Loading analytics...</div></section>;
  if (error) return <section className="section page-section"><p className="form-error">{error}</p></section>;
  const totals = data?.totals || {};
  const charts = data?.charts || {};

  return (
    <section className="section dashboard page-section">
      <div className="dashboard-heading"><div><span className="eyebrow dark">REAL-TIME INSIGHTS</span><h1>{user?.role === 'admin' ? 'Platform analytics' : 'Organizer analytics'}</h1></div></div>
      <div className="filters analytics-filters"><label>From<input type="date" value={from} onChange={(event) => setFrom(event.target.value)} /></label><label>To<input type="date" value={to} onChange={(event) => setTo(event.target.value)} /></label><button className="button button-primary" onClick={load}>Apply filters</button></div>
      <div className="stat-grid">
        {Object.entries(totals).slice(0, 8).map(([label, value]) => <div key={label}><p>{label.replace(/([A-Z])/g, ' $1').replace(/^./, (letter) => letter.toUpperCase())}</p><strong>{typeof value === 'number' && label.toLowerCase().includes('revenue') ? `₹${value.toLocaleString('en-IN')}` : value == null ? '0' : value.toLocaleString?.() || value}</strong></div>)}
      </div>
      <div className="analytics-grid">
        {charts.monthlyRevenue && <ChartPanel title="Monthly revenue"><ResponsiveContainer width="100%" height={280}><LineChart data={charts.monthlyRevenue}><CartesianGrid strokeDasharray="3 3" /><XAxis dataKey="_id" /><YAxis /><Tooltip /><Line type="monotone" dataKey="value" stroke="#7548e9" /></LineChart></ResponsiveContainer></ChartPanel>}
        {charts.monthlyBookings && <ChartPanel title="Monthly bookings"><ResponsiveContainer width="100%" height={280}><BarChart data={charts.monthlyBookings}><CartesianGrid strokeDasharray="3 3" /><XAxis dataKey="_id" /><YAxis /><Tooltip /><Bar dataKey="value" fill="#7548e9" /></BarChart></ResponsiveContainer></ChartPanel>}
        {charts.registrationTrends && <ChartPanel title="User registrations"><ResponsiveContainer width="100%" height={280}><LineChart data={charts.registrationTrends}><CartesianGrid strokeDasharray="3 3" /><XAxis dataKey="_id" /><YAxis /><Tooltip /><Line type="monotone" dataKey="value" stroke="#22a9b8" /></LineChart></ResponsiveContainer></ChartPanel>}
        {charts.categoryPopularity && <ChartPanel title="Popular categories"><ResponsiveContainer width="100%" height={280}><BarChart data={charts.categoryPopularity}><CartesianGrid strokeDasharray="3 3" /><XAxis dataKey="_id" /><YAxis /><Tooltip /><Bar dataKey="value" fill="#7548e9" /></BarChart></ResponsiveContainer></ChartPanel>}
        {charts.topEvents && <ChartPanel title="Most booked events"><ResponsiveContainer width="100%" height={280}><BarChart data={charts.topEvents} layout="vertical"><CartesianGrid strokeDasharray="3 3" /><XAxis type="number" /><YAxis type="category" dataKey="name" width={120} /><Tooltip /><Bar dataKey="value" fill="#7548e9" /></BarChart></ResponsiveContainer></ChartPanel>}
        {charts.attendance && <ChartPanel title="Event attendance"><ResponsiveContainer width="100%" height={280}><BarChart data={charts.attendance}><CartesianGrid strokeDasharray="3 3" /><XAxis dataKey="name" /><YAxis /><Tooltip /><Bar dataKey="value" fill="#22a9b8" /></BarChart></ResponsiveContainer></ChartPanel>}
        {charts.paymentStatuses && <ChartPanel title="Payment status"><ResponsiveContainer width="100%" height={280}><PieChart><Pie data={charts.paymentStatuses} dataKey="value" nameKey="_id" fill="#7548e9" label /><Tooltip /><Legend /></PieChart></ResponsiveContainer></ChartPanel>}
        {charts.refundStats && <ChartPanel title="Refund statistics"><ResponsiveContainer width="100%" height={280}><BarChart data={charts.refundStats}><CartesianGrid strokeDasharray="3 3" /><XAxis dataKey="_id" /><YAxis /><Tooltip /><Bar dataKey="value" fill="#d14a73" /></BarChart></ResponsiveContainer></ChartPanel>}
        {charts.eventRevenue && <ChartPanel title="Event revenue"><ResponsiveContainer width="100%" height={280}><BarChart data={charts.eventRevenue}><CartesianGrid strokeDasharray="3 3" /><XAxis dataKey="name" /><YAxis /><Tooltip /><Bar dataKey="revenue" fill="#7548e9" /></BarChart></ResponsiveContainer></ChartPanel>}
        {charts.ticketCategories && <ChartPanel title="Ticket category performance"><ResponsiveContainer width="100%" height={280}><BarChart data={charts.ticketCategories}><CartesianGrid strokeDasharray="3 3" /><XAxis dataKey="_id" /><YAxis /><Tooltip /><Bar dataKey="tickets" fill="#7548e9" /></BarChart></ResponsiveContainer></ChartPanel>}
        {charts.dailyBookings && <ChartPanel title="Daily bookings"><ResponsiveContainer width="100%" height={280}><LineChart data={charts.dailyBookings}><CartesianGrid strokeDasharray="3 3" /><XAxis dataKey="_id" /><YAxis /><Tooltip /><Line type="monotone" dataKey="value" stroke="#7548e9" /></LineChart></ResponsiveContainer></ChartPanel>}
      </div>
      {!Object.values(charts).some((chart) => chart?.length) && <div className="empty-state">No analytics data exists for the selected period.</div>}
    </section>
  );
}
