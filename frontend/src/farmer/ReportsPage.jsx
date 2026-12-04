import React, { useState, useEffect } from 'react';
import { Download, Printer, FileSpreadsheet } from 'lucide-react';
import api, { getErrorMessage } from '../services/api';
import { useToast } from '../context/ToastContext';
import { PageHeader, SectionCard, Button } from '../components/UI';

const REPORT_TYPES = [
  { id: 'farm_performance', label: 'Farm Performance' },
  { id: 'crop_growth', label: 'Crop Growth' },
  { id: 'soil_health', label: 'Soil Health' },
  { id: 'water_consumption', label: 'Water Consumption' },
  { id: 'irrigation_history', label: 'Irrigation History' },
  { id: 'disease_detection', label: 'Disease Detection' },
  { id: 'ai_predictions', label: 'AI Predictions' },
  { id: 'simulation_comparisons', label: 'Simulation Comparisons' },
  { id: 'sensor_history', label: 'Sensor History' },
];

export default function ReportsPage() {
  const toast = useToast();
  const [farms, setFarms] = useState([]);
  const [filters, setFilters] = useState({
    reportType: 'farm_performance',
    farmId: '',
    startDate: '',
    endDate: '',
  });
  const [report, setReport] = useState({ columns: [], records: [], summary: {} });
  const [loading, setLoading] = useState(false);

  const loadReport = async () => {
    setLoading(true);
    try {
      const q = new URLSearchParams();
      Object.entries(filters).forEach(([k, v]) => { if (v) q.append(k, v); });
      const res = await api.get(`/reports?${q.toString()}`);
      setReport(res.data.data);
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    api.get('/farms').then((res) => setFarms(res.data.data || []));
    loadReport();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleDownload = async (format) => {
    try {
      const q = new URLSearchParams({ format });
      Object.entries(filters).forEach(([k, v]) => { if (v) q.append(k, v); });
      const res = await api.get(`/reports/export?${q.toString()}`, { responseType: 'blob' });
      const url = window.URL.createObjectURL(new Blob([res.data]));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `agritwin-${filters.reportType}.${format === 'excel' ? 'xlsx' : 'pdf'}`);
      document.body.appendChild(link);
      link.click();
      link.remove();
      toast.success(`Downloaded ${format.toUpperCase()} report`);
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  return (
    <div>
      <PageHeader
        title="Reports & Analytics"
        subtitle="Generate printable, PDF, and Excel reports directly from live MongoDB records."
        actions={
          <div className="flex flex-wrap gap-2 no-print">
            <Button variant="outline" size="sm" onClick={() => window.print()}>
              <Printer className="w-4 h-4" /> Print
            </Button>
            <Button variant="outline" size="sm" onClick={() => handleDownload('excel')}>
              <FileSpreadsheet className="w-4 h-4" /> Export Excel
            </Button>
            <Button size="sm" onClick={() => handleDownload('pdf')}>
              <Download className="w-4 h-4" /> Download PDF
            </Button>
          </div>
        }
      />

      {/* Filters */}
      <SectionCard className="mb-6 no-print">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Report Type</label>
            <select className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white" value={filters.reportType} onChange={(e) => setFilters({ ...filters, reportType: e.target.value })}>
              {REPORT_TYPES.map((r) => <option key={r.id} value={r.id}>{r.label}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Farm</label>
            <select className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white" value={filters.farmId} onChange={(e) => setFilters({ ...filters, farmId: e.target.value })}>
              <option value="">All Farms</option>
              {farms.map((f) => <option key={f._id} value={f._id}>{f.name}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Start Date</label>
            <input type="date" className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg" value={filters.startDate} onChange={(e) => setFilters({ ...filters, startDate: e.target.value })} />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">End Date</label>
            <input type="date" className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg" value={filters.endDate} onChange={(e) => setFilters({ ...filters, endDate: e.target.value })} />
          </div>
          <Button onClick={loadReport} loading={loading}>Generate Report</Button>
        </div>
      </SectionCard>

      <SectionCard
        title={REPORT_TYPES.find((r) => r.id === filters.reportType)?.label || 'Report'}
        subtitle={`Summary: ${Object.entries(report.summary || {}).map(([k, v]) => `${k}: ${v}`).join(' • ')}`}
      >
        {report.records.length === 0 ? (
          <p className="text-sm text-slate-500 py-8 text-center">No records matched the selected filters.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500 uppercase">
                  {report.columns.map((c) => <th key={c} className="py-2.5 pr-3">{c}</th>)}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {report.records.map((row, i) => (
                  <tr key={i} className="hover:bg-slate-50">
                    {report.columns.map((c) => <td key={c} className="py-2.5 pr-3 text-slate-700">{String(row[c] ?? '-')}</td>)}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </SectionCard>
    </div>
  );
}
