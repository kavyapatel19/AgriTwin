import React, { useState, useEffect } from 'react';
import { Tractor, Layers, Microscope, BrainCircuit, CheckCircle2 } from 'lucide-react';
import api, { getErrorMessage } from '../services/api';
import { useToast } from '../context/ToastContext';
import { PageHeader, StatCard, SectionCard, Badge, Button, Modal } from '../components/UI';

export default function ExpertDashboard() {
  const toast = useToast();
  const [data, setData] = useState({ farms: [], zones: [], diseaseReports: [], predictions: [] });
  const [reviewModal, setReviewModal] = useState(null);
  const [form, setForm] = useState({ decision: 'verified', correctedDiagnosis: '', notes: '', recommendationText: '' });
  const [submitting, setSubmitting] = useState(false);

  const loadData = async () => {
    try {
      const res = await api.get('/expert/assigned-farms');
      setData(res.data.data || { farms: [], zones: [], diseaseReports: [], predictions: [] });
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  useEffect(() => {
    loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const openReview = (targetType, item) => {
    setReviewModal({ targetType, item });
    setForm({
      decision: targetType === 'disease_report' ? 'verified' : 'approved',
      correctedDiagnosis: item.diseaseName || '',
      notes: '',
      recommendationText: '',
    });
  };

  const submitReview = async (e) => {
    e.preventDefault();
    if (!reviewModal) return;
    setSubmitting(true);
    try {
      await api.post('/expert/reviews', {
        farmId: reviewModal.item.farm?._id || reviewModal.item.farm,
        zoneId: reviewModal.item.zone?._id || reviewModal.item.zone,
        targetType: reviewModal.targetType,
        targetId: reviewModal.item._id,
        ...form,
      });
      toast.success('Review saved and farmer notified');
      setReviewModal(null);
      loadData();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  const pendingDiseases = data.diseaseReports.filter((r) => r.expertReviewStatus === 'pending');
  const pendingPreds = data.predictions.filter((p) => p.expertReviewStatus === 'pending');

  return (
    <div>
      <PageHeader
        title="Agriculture Expert Dashboard"
        subtitle="Verify disease detections, review AI predictions, and advise farmers on assigned farms."
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <StatCard title="Assigned Farms" value={data.farms.length} icon={Tractor} tone="green" />
        <StatCard title="Monitored Zones" value={data.zones.length} icon={Layers} tone="emerald" />
        <StatCard title="Pending Disease Reviews" value={pendingDiseases.length} icon={Microscope} tone="amber" />
        <StatCard title="Pending AI Reviews" value={pendingPreds.length} icon={BrainCircuit} tone="lime" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <SectionCard title="Disease Detection Reports Queue" subtitle="Verify, correct, or reject AI leaf analyses">
          <div className="space-y-3">
            {data.diseaseReports.length === 0 ? (
              <p className="text-xs text-slate-500 text-center py-6">No disease reports for assigned farms.</p>
            ) : (
              data.diseaseReports.map((r) => (
                <div key={r._id} className="p-3.5 rounded-xl border border-slate-200 bg-[#F8FAF7] flex items-start gap-3">
                  <img src={r.imageUrl} alt="Leaf" className="w-16 h-16 rounded-lg object-cover border border-slate-200 shrink-0 bg-white" />
                  <div className="flex-1 min-w-0 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <p className="font-semibold text-slate-800 truncate">{r.predictedCondition}</p>
                      <Badge variant={r.expertReviewStatus === 'pending' ? 'warning' : 'success'}>{r.expertReviewStatus}</Badge>
                    </div>
                    <p className="text-slate-500 mt-0.5">{r.farm?.name} • {r.zone?.name}</p>
                    <p className="text-slate-600 mt-1">Confidence: {r.confidence !== null ? `${Math.round(r.confidence * 100)}%` : 'N/A'}</p>
                    <div className="mt-2">
                      <Button size="sm" variant="outline" onClick={() => openReview('disease_report', r)}>
                        <CheckCircle2 className="w-3.5 h-3.5" /> Review Report
                      </Button>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </SectionCard>

        <SectionCard title="AI Predictions Review Queue" subtitle="Validate yield, moisture, and risk models">
          <div className="space-y-3">
            {data.predictions.length === 0 ? (
              <p className="text-xs text-slate-500 text-center py-6">No AI predictions found.</p>
            ) : (
              data.predictions.slice(0, 8).map((p) => (
                <div key={p._id} className="p-3.5 rounded-xl border border-slate-200 bg-[#F8FAF7] text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-slate-800 uppercase">{p.predictionType.replace(/_/g, ' ')}</span>
                    <Badge variant={p.expertReviewStatus === 'pending' ? 'warning' : p.expertReviewStatus === 'approved' ? 'success' : 'danger'}>
                      {p.expertReviewStatus}
                    </Badge>
                  </div>
                  <p className="text-slate-500 mt-0.5">{p.farm?.name} • {p.zone?.name} ({p.modelType})</p>
                  <p className="text-slate-700 mt-1">{p.confidenceOrRange}</p>
                  <div className="mt-2">
                    <Button size="sm" variant="outline" onClick={() => openReview('prediction', p)}>
                      Review Prediction
                    </Button>
                  </div>
                </div>
              ))
            )}
          </div>
        </SectionCard>
      </div>

      <Modal open={Boolean(reviewModal)} onClose={() => setReviewModal(null)} title="Submit Expert Review">
        <form onSubmit={submitReview} className="space-y-3.5">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Decision</label>
            <select className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white" value={form.decision} onChange={(e) => setForm({ ...form, decision: e.target.value })}>
              {reviewModal?.targetType === 'disease_report' ? (
                <>
                  <option value="verified">Verify Classification</option>
                  <option value="corrected">Correct Diagnosis</option>
                  <option value="rejected">Reject / Invalid Sample</option>
                </>
              ) : (
                <>
                  <option value="approved">Approve Prediction</option>
                  <option value="rejected">Reject Prediction</option>
                </>
              )}
            </select>
          </div>

          {reviewModal?.targetType === 'disease_report' && form.decision === 'corrected' && (
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Corrected Disease / Condition</label>
              <input required className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg" value={form.correctedDiagnosis} onChange={(e) => setForm({ ...form, correctedDiagnosis: e.target.value })} />
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Expert Assessment Notes</label>
            <textarea required rows="3" className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg" value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Actionable Recommendation for Farmer (Optional)</label>
            <textarea rows="2" className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg" value={form.recommendationText} onChange={(e) => setForm({ ...form, recommendationText: e.target.value })} />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setReviewModal(null)}>Cancel</Button>
            <Button type="submit" loading={submitting}>Submit Review</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
