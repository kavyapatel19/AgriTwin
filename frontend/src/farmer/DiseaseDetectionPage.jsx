import React, { useState, useEffect } from 'react';
import { Upload, Microscope, AlertTriangle, CheckCircle2 } from 'lucide-react';
import api, { getErrorMessage } from '../services/api';
import { useToast } from '../context/ToastContext';
import { PageHeader, SectionCard, Button, Badge } from '../components/UI';

export default function DiseaseDetectionPage() {
  const toast = useToast();
  const [farms, setFarms] = useState([]);
  const [zones, setZones] = useState([]);
  const [reports, setReports] = useState([]);
  const [selectedFarmId, setSelectedFarmId] = useState('');
  const [selectedZoneId, setSelectedZoneId] = useState('');
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState('');
  const [analyzing, setAnalyzing] = useState(false);
  const [latestReport, setLatestReport] = useState(null);

  const loadReports = async () => {
    try {
      const res = await api.get('/ai/disease-detection');
      const list = res.data.data || [];
      setReports(list);
      if (list.length > 0 && !latestReport) setLatestReport(list[0]);
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  useEffect(() => {
    api.get('/farms').then((res) => {
      const list = res.data.data || [];
      setFarms(list);
      if (list.length > 0) setSelectedFarmId(list[0]._id);
    });
    loadReports();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!selectedFarmId) return;
    api.get(`/farms/${selectedFarmId}/zones`).then((res) => {
      const zList = res.data.data || [];
      setZones(zList);
      if (zList.length > 0) setSelectedZoneId(zList[0]._id);
    });
  }, [selectedFarmId]);

  const handleFileChange = (e) => {
    const f = e.target.files?.[0];
    if (!f) return;
    setFile(f);
    setPreview(URL.createObjectURL(f));
  };

  const handleAnalyze = async (e) => {
    e.preventDefault();
    if (!file || !selectedZoneId) {
      toast.warning('Select a zone and upload a crop leaf image first.');
      return;
    }
    setAnalyzing(true);
    try {
      const fd = new FormData();
      fd.append('image', file);
      fd.append('zoneId', selectedZoneId);
      const res = await api.post('/ai/disease-detection', fd);
      const report = res.data.data;
      setLatestReport(report);
      setReports((prev) => [report, ...prev]);
      toast.success('Leaf image analyzed and saved to MongoDB');
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setAnalyzing(false);
    }
  };

  return (
    <div>
      <PageHeader
        title="AI Crop Disease Detection"
        subtitle="Upload crop leaf images for TensorFlow.js spectral analysis, transparent confidence scoring, and expert verification."
      />

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-6">
        <SectionCard title="Upload Leaf Image" subtitle="JPEG, PNG, or WEBP (max 5 MB)">
          <form onSubmit={handleAnalyze} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Farm</label>
              <select className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white" value={selectedFarmId} onChange={(e) => setSelectedFarmId(e.target.value)}>
                {farms.map((f) => <option key={f._id} value={f._id}>{f.name}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Zone & Crop</label>
              <select className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white" value={selectedZoneId} onChange={(e) => setSelectedZoneId(e.target.value)}>
                {zones.map((z) => <option key={z._id} value={z._id}>{z.name} ({z.cropType})</option>)}
              </select>
            </div>

            <label className="block border-2 border-dashed border-slate-300 hover:border-[#059669] rounded-xl p-5 text-center cursor-pointer transition-colors">
              <input type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={handleFileChange} />
              {preview ? (
                <img src={preview} alt="Leaf preview" className="max-h-40 mx-auto rounded-lg object-contain" />
              ) : (
                <div className="text-slate-500">
                  <Upload className="w-7 h-7 mx-auto text-[#059669] mb-2" />
                  <p className="text-xs font-medium">Click to select a crop leaf photo</p>
                </div>
              )}
            </label>

            <Button type="submit" loading={analyzing} className="w-full">
              <Microscope className="w-4 h-4" /> Analyze Leaf Image
            </Button>
          </form>
        </SectionCard>

        <SectionCard
          title="Analysis Result"
          subtitle={latestReport ? `${latestReport.farm?.name || ''} • ${latestReport.zone?.name || ''}` : 'Upload an image to view prediction'}
          action={
            latestReport && (
              <Badge
                variant={
                  latestReport.analysisStatus === 'inconclusive' || latestReport.analysisStatus === 'model_unavailable'
                    ? 'warning'
                    : latestReport.severity === 'None'
                    ? 'success'
                    : 'danger'
                }
              >
                {latestReport.analysisStatus.toUpperCase()}
              </Badge>
            )
          }
          className="lg:col-span-2"
        >
          {!latestReport ? (
            <p className="text-sm text-slate-500 py-8 text-center">No disease report selected.</p>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
              <div className="md:col-span-1">
                <img
                  src={latestReport.imageUrl}
                  alt={latestReport.predictedCondition}
                  className="w-full h-48 object-cover rounded-xl border border-slate-200 bg-slate-50"
                />
                <p className="text-[11px] text-slate-400 mt-2">
                  Detected: {new Date(latestReport.createdAt).toLocaleString()}
                </p>
              </div>
              <div className="md:col-span-2 space-y-3 text-xs">
                <div>
                  <p className="text-slate-500 uppercase font-semibold">Predicted Condition</p>
                  <p className="text-base font-bold text-slate-800 mt-0.5">{latestReport.predictedCondition}</p>
                </div>
                <div className="flex flex-wrap gap-3">
                  <div>
                    <span className="text-slate-500">Disease:</span>{' '}
                    <strong className="text-slate-800">{latestReport.diseaseName}</strong>
                  </div>
                  <div>
                    <span className="text-slate-500">Confidence:</span>{' '}
                    <strong className="text-[#166534]">
                      {latestReport.confidence !== null ? `${Math.round(latestReport.confidence * 100)}%` : 'Unavailable'}
                    </strong>
                  </div>
                  <div>
                    <span className="text-slate-500">Expert Review:</span>{' '}
                    <Badge variant={latestReport.expertReviewStatus === 'verified' ? 'success' : 'neutral'}>
                      {latestReport.expertReviewStatus}
                    </Badge>
                  </div>
                </div>

                {latestReport.analysisStatus === 'inconclusive' && (
                  <div className="p-3 rounded-lg bg-amber-50 border border-amber-200 text-amber-800 flex items-start gap-2">
                    <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>Confidence is below threshold or vegetation signal is ambiguous. Expert review is recommended before treatment.</span>
                  </div>
                )}

                <div>
                  <p className="font-semibold text-slate-700 mb-1">Observed Symptoms & Spectral Signals</p>
                  <ul className="list-disc pl-4 text-slate-600 space-y-0.5">
                    {(latestReport.symptoms || []).map((s, i) => <li key={i}>{s}</li>)}
                  </ul>
                </div>

                <div>
                  <p className="font-semibold text-slate-700 mb-1">Suggested Next Steps</p>
                  <ul className="list-disc pl-4 text-slate-600 space-y-0.5">
                    {(latestReport.suggestedNextSteps || []).map((s, i) => <li key={i}>{s}</li>)}
                  </ul>
                </div>

                {latestReport.expertNotes && (
                  <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-900 flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                    <div>
                      <p className="font-semibold">Expert Note ({latestReport.reviewedBy?.name || 'Agronomist'}):</p>
                      <p>{latestReport.expertNotes}</p>
                    </div>
                  </div>
                )}

                <p className="text-[11px] text-slate-400 pt-1">
                  Engine: {latestReport.modelInfo?.engine} ({latestReport.modelInfo?.note})
                </p>
              </div>
            </div>
          )}
        </SectionCard>
      </div>

      <SectionCard title="Detection History">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-slate-500 uppercase">
                <th className="py-2 pr-3">Date</th>
                <th className="py-2 pr-3">Zone</th>
                <th className="py-2 pr-3">Predicted Condition</th>
                <th className="py-2 pr-3">Confidence</th>
                <th className="py-2 pr-3">Expert Status</th>
                <th className="py-2 text-right">View</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {reports.map((r) => (
                <tr key={r._id} className="hover:bg-slate-50">
                  <td className="py-2.5 pr-3 text-slate-500">{new Date(r.createdAt).toLocaleDateString()}</td>
                  <td className="py-2.5 pr-3 font-medium text-slate-800">{r.zone?.name || '-'}</td>
                  <td className="py-2.5 pr-3">{r.predictedCondition}</td>
                  <td className="py-2.5 pr-3">{r.confidence !== null ? `${Math.round(r.confidence * 100)}%` : 'N/A'}</td>
                  <td className="py-2.5 pr-3"><Badge variant={r.expertReviewStatus === 'pending' ? 'warning' : 'success'}>{r.expertReviewStatus}</Badge></td>
                  <td className="py-2.5 text-right">
                    <button onClick={() => setLatestReport(r)} className="text-[#166534] font-semibold hover:underline">Inspect</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </SectionCard>
    </div>
  );
}
