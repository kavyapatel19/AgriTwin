import React, { useState, useEffect } from 'react';
import { Send, Bot, User as UserIcon, Plus } from 'lucide-react';
import api, { getErrorMessage } from '../services/api';
import { useToast } from '../context/ToastContext';
import { PageHeader, SectionCard, Button, Badge } from '../components/UI';

const SUGGESTED_QUESTIONS = [
  'What is the current condition of my farm?',
  'Which zone requires attention?',
  'Why is my soil moisture decreasing?',
  'How much water might be required?',
  'Explain my latest AI prediction.',
  'Compare current and historical conditions.',
];

export default function AssistantPage() {
  const toast = useToast();
  const [farms, setFarms] = useState([]);
  const [zones, setZones] = useState([]);
  const [selectedFarmId, setSelectedFarmId] = useState('');
  const [selectedZoneId, setSelectedZoneId] = useState('');
  const [conversations, setConversations] = useState([]);
  const [activeConvId, setActiveConvId] = useState(null);
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);

  const loadConversations = async () => {
    const res = await api.get('/ai/assistant/conversations');
    const list = res.data.data || [];
    setConversations(list);
    if (list.length > 0 && !activeConvId) {
      selectConversation(list[0]._id);
    }
  };

  const selectConversation = async (id) => {
    setActiveConvId(id);
    const res = await api.get(`/ai/assistant/conversations/${id}`);
    setMessages(res.data.data.messages || []);
  };

  useEffect(() => {
    api.get('/farms').then((res) => {
      const list = res.data.data || [];
      setFarms(list);
      if (list.length > 0) setSelectedFarmId(list[0]._id);
    });
    loadConversations();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!selectedFarmId) return;
    api.get(`/farms/${selectedFarmId}/zones`).then((res) => {
      setZones(res.data.data || []);
    });
  }, [selectedFarmId]);

  const askQuestion = async (qText) => {
    const q = (qText || input).trim();
    if (!q) return;
    setSending(true);
    setInput('');
    try {
      const res = await api.post('/ai/assistant/ask', {
        question: q,
        farmId: selectedFarmId || undefined,
        zoneId: selectedZoneId || undefined,
        conversationId: activeConvId || undefined,
      });
      const { conversation, userMessage, assistantMessage } = res.data.data;
      setActiveConvId(conversation._id);
      setMessages((prev) => [...prev, userMessage, assistantMessage]);
      loadConversations();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSending(false);
    }
  };

  return (
    <div>
      <PageHeader
        title="AI Farming Assistant"
        subtitle="Ask questions grounded strictly in your authorized MongoDB farm telemetry, predictions, and recommendations."
        actions={
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              setActiveConvId(null);
              setMessages([]);
            }}
          >
            <Plus className="w-4 h-4" /> New Chat
          </Button>
        }
      />

      <div className="grid grid-cols-1 lg:grid-cols-4 gap-5">
        {/* Sidebar: Context & History */}
        <div className="space-y-4">
          <SectionCard title="Farm & Zone Context">
            <div className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Farm</label>
                <select className="w-full px-2.5 py-2 text-xs border border-slate-300 rounded-lg bg-white" value={selectedFarmId} onChange={(e) => setSelectedFarmId(e.target.value)}>
                  {farms.map((f) => <option key={f._id} value={f._id}>{f.name}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Zone (Optional)</label>
                <select className="w-full px-2.5 py-2 text-xs border border-slate-300 rounded-lg bg-white" value={selectedZoneId} onChange={(e) => setSelectedZoneId(e.target.value)}>
                  <option value="">All Zones</option>
                  {zones.map((z) => <option key={z._id} value={z._id}>{z.name}</option>)}
                </select>
              </div>
            </div>
          </SectionCard>

          <SectionCard title="Conversation History">
            <div className="space-y-1.5 max-h-64 overflow-y-auto">
              {conversations.length === 0 ? (
                <p className="text-xs text-slate-400">No conversations yet.</p>
              ) : (
                conversations.map((c) => (
                  <button
                    key={c._id}
                    onClick={() => selectConversation(c._id)}
                    className={`w-full text-left px-3 py-2 rounded-lg text-xs truncate ${
                      activeConvId === c._id ? 'bg-emerald-50 text-[#166534] font-semibold' : 'text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    {c.title}
                  </button>
                ))
              )}
            </div>
          </SectionCard>
        </div>

        {/* Chat Area */}
        <SectionCard className="lg:col-span-3 flex flex-col min-h-[540px]">
          <div className="flex flex-wrap gap-1.5 mb-4">
            {SUGGESTED_QUESTIONS.map((q) => (
              <button
                key={q}
                onClick={() => askQuestion(q)}
                className="px-2.5 py-1 rounded-full text-xs bg-emerald-50 text-[#166534] hover:bg-emerald-100 border border-emerald-200"
              >
                {q}
              </button>
            ))}
          </div>

          <div className="flex-1 overflow-y-auto space-y-3 max-h-[380px] pr-1 mb-4">
            {messages.length === 0 ? (
              <div className="text-center py-12 text-slate-500 text-sm">
                <Bot className="w-8 h-8 text-[#059669] mx-auto mb-2" />
                Ask anything about your soil moisture, crop health, irrigation schedule, or AI predictions.
              </div>
            ) : (
              messages.map((m) => (
                <div key={m._id} className={`flex gap-3 ${m.sender === 'user' ? 'justify-end' : 'justify-start'}`}>
                  {m.sender === 'assistant' && (
                    <div className="w-7 h-7 rounded-full bg-[#166534] text-white flex items-center justify-center shrink-0 mt-1">
                      <Bot className="w-4 h-4" />
                    </div>
                  )}
                  <div
                    className={`max-w-[80%] rounded-2xl px-4 py-3 text-xs leading-relaxed whitespace-pre-line ${
                      m.sender === 'user'
                        ? 'bg-[#166534] text-white'
                        : 'bg-[#F8FAF7] border border-slate-200 text-slate-800'
                    }`}
                  >
                    {m.content}
                    {m.sender === 'assistant' && m.referencedRecords?.length > 0 && (
                      <div className="mt-2 pt-2 border-t border-slate-200/70 flex flex-wrap gap-1">
                        {m.referencedRecords.slice(0, 4).map((ref, idx) => (
                          <Badge key={idx} variant="neutral">{ref.label}</Badge>
                        ))}
                      </div>
                    )}
                  </div>
                  {m.sender === 'user' && (
                    <div className="w-7 h-7 rounded-full bg-slate-200 text-slate-700 flex items-center justify-center shrink-0 mt-1">
                      <UserIcon className="w-4 h-4" />
                    </div>
                  )}
                </div>
              ))
            )}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              askQuestion();
            }}
            className="flex gap-2 pt-3 border-t border-slate-100"
          >
            <input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask about your farm's live status..."
              className="flex-1 px-4 py-2.5 text-sm border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#059669]"
            />
            <Button type="submit" loading={sending}>
              <Send className="w-4 h-4" /> Send
            </Button>
          </form>
        </SectionCard>
      </div>
    </div>
  );
}
