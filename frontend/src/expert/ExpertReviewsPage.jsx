import React, { useState, useEffect } from 'react';
import api, { getErrorMessage } from '../services/api';
import { useToast } from '../context/ToastContext';
import { PageHeader, SectionCard, Badge } from '../components/UI';

export default function ExpertReviewsPage() {
  const toast = useToast();
  const [reviews, setReviews] = useState([]);

  useEffect(() => {
    api.get('/expert/reviews').then((res) => setReviews(res.data.data || [])).catch((e) => toast.error(getErrorMessage(e)));
  }, [toast]);

  return (
    <div>
      <PageHeader title="Consultation & Review History" subtitle="Complete audit trail of verified diagnoses, prediction reviews, and farmer consultations." />
      <SectionCard title="Recorded Expert Reviews">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-slate-500 uppercase">
                <th className="py-2.5 pr-3">Date</th>
                <th className="py-2.5 pr-3">Farm / Farmer</th>
                <th className="py-2.5 pr-3">Target</th>
                <th className="py-2.5 pr-3">Decision</th>
                <th className="py-2.5">Notes & Advice</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {reviews.map((r) => (
                <tr key={r._id} className="hover:bg-slate-50">
                  <td className="py-2.5 pr-3 text-slate-500">{new Date(r.createdAt).toLocaleDateString()}</td>
                  <td className="py-2.5 pr-3 font-medium text-slate-800">{r.farm?.name} ({r.farmer?.name})</td>
                  <td className="py-2.5 pr-3 capitalize">{r.targetType.replace(/_/g, ' ')}</td>
                  <td className="py-2.5 pr-3"><Badge variant="success">{r.decision}</Badge></td>
                  <td className="py-2.5 text-slate-700">{r.notes} {r.recommendationText && `• Advice: ${r.recommendationText}`}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </SectionCard>
    </div>
  );
}
