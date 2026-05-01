import React, { useCallback, useMemo, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import ConfidenceIndicator from '../components/ConfidenceIndicator.jsx';
import ErrorBanner from '../components/ErrorBanner.jsx';
import { createInteraction, processChat } from '../redux/slices/interactionSlice.js';
import { addToast } from '../redux/slices/uiSlice.js';

const nowForInput = () => new Date().toISOString().slice(0, 16);

const initialForm = () => ({
  hcp_id: '',
  hcp_name: '',
  interaction_type: 'meeting',
  interaction_date: nowForInput(),
  duration_minutes: 30,
  sentiment: 'neutral',
  brochures_shared: false,
  topics_discussed: [],
  key_outcomes: [],
  next_steps: [],
  products_discussed: [],
  notes: '',
  confidence_score: 0
});

const cleanList = (value) => (
  Array.isArray(value)
    ? value
    : String(value || '').split(',')
).map((item) => String(item).trim()).filter(Boolean);

const toInputDate = (value) => {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value).slice(0, 16);
  return date.toISOString().slice(0, 16);
};

const displayDate = (value) => {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleString();
};

function ReadOnlyTags({ items, empty = 'Waiting for AI' }) {
  const normalized = cleanList(items);
  if (normalized.length === 0) return <span className="muted tag-empty">{empty}</span>;
  return (
    <div className="tag-list readonly-tags">
      {normalized.map((item) => <span className="chip" key={item}>{item}</span>)}
    </div>
  );
}

function ReadOnlyField({ label, value, className = '' }) {
  return (
    <label className={className}>
      {label}
      <input readOnly value={value || ''} />
    </label>
  );
}

function LogInteraction() {
  const dispatch = useDispatch();
  const [messages, setMessages] = useState([
    {
      role: 'assistant',
      content: 'Tell me what happened in the HCP interaction. I will fill the form on the left for you.',
      timestamp: new Date().toISOString()
    }
  ]);
  const [chatInput, setChatInput] = useState('');
  const [formData, setFormData] = useState(initialForm);
  const [flashFields, setFlashFields] = useState([]);
  const { chatError, chatResult, chatStatus, saveError, saveStatus } = useSelector((state) => state.interactions);

  const isSubmitting = saveStatus === 'loading';
  const isProcessing = chatStatus === 'loading';
  const aiData = chatResult?.extracted_data || null;
  const aiRecommendations = chatResult?.recommendations || null;

  const mergeAIData = useCallback((data) => {
    if (!data) return;
    const patch = {};
    if (data.hcp_id) patch.hcp_id = data.hcp_id;
    if (data.doctor_name) patch.hcp_name = data.doctor_name;
    if (data.interaction_type) patch.interaction_type = data.interaction_type;
    if (data.interaction_date) patch.interaction_date = toInputDate(data.interaction_date);
    if (data.duration_minutes !== null && data.duration_minutes !== undefined) patch.duration_minutes = data.duration_minutes;
    if (data.sentiment) patch.sentiment = data.sentiment;
    if (typeof data.brochures_shared === 'boolean') patch.brochures_shared = data.brochures_shared;
    if (data.summary) patch.notes = data.summary;
    if (data.confidence_score !== undefined) patch.confidence_score = data.confidence_score;
    if (data.topics) patch.topics_discussed = cleanList(data.topics);
    if (data.outcomes) patch.key_outcomes = cleanList(data.outcomes);
    if (data.next_steps) patch.next_steps = cleanList(data.next_steps);
    if (data.products_discussed) patch.products_discussed = cleanList(data.products_discussed);

    const changed = Object.keys(patch);
    setFormData((current) => ({ ...current, ...patch }));
    setFlashFields(changed);
    window.setTimeout(() => setFlashFields([]), 1300);
  }, []);

  const submitChatMessage = useCallback(async (event) => {
    event.preventDefault();
    const content = chatInput.trim();
    if (!content || isProcessing) return;

    const userMessage = { role: 'user', content, timestamp: new Date().toISOString() };
    const nextMessages = [...messages, userMessage];
    setMessages(nextMessages);
    setChatInput('');

    try {
      const result = await dispatch(processChat({
        message: content,
        conversation_history: nextMessages,
        current_form: {
          ...formData,
          doctor_name: formData.hcp_name,
          topics: formData.topics_discussed,
          outcomes: formData.key_outcomes
        }
      })).unwrap();
      mergeAIData(result.extracted_data);
      setMessages((current) => [
        ...current,
        {
          role: 'assistant',
          content: result.response || 'Done. I updated the interaction form.',
          timestamp: new Date().toISOString()
        }
      ]);
    } catch (error) {
      dispatch(addToast({ type: 'warning', message: error.message || 'AI assistant unavailable.' }));
    }
  }, [chatInput, dispatch, formData, isProcessing, mergeAIData, messages]);

  const submitForm = useCallback(async (event) => {
    event.preventDefault();
    if (!formData.hcp_name.trim()) {
      dispatch(addToast({ type: 'warning', message: 'Ask the AI assistant to capture an HCP name first.' }));
      return;
    }

    const payload = {
      hcp_id: Number(formData.hcp_id || 1),
      interaction_type: formData.interaction_type || 'meeting',
      interaction_date: formData.interaction_date,
      duration_minutes: Number(formData.duration_minutes || 0),
      topics_discussed: formData.topics_discussed,
      key_outcomes: [
        ...formData.key_outcomes,
        ...(formData.brochures_shared ? ['Brochures shared'] : [])
      ],
      next_steps: formData.next_steps,
      notes: [
        formData.notes,
        `HCP: ${formData.hcp_name}`,
        `Sentiment: ${formData.sentiment}`,
        formData.products_discussed.length ? `Products: ${formData.products_discussed.join(', ')}` : ''
      ].filter(Boolean).join('\n'),
      source: 'chat',
      confidence_score: formData.confidence_score
    };

    try {
      await dispatch(createInteraction(payload)).unwrap();
      dispatch(addToast({ type: 'success', message: 'Interaction saved from AI-filled form.' }));
      setFormData(initialForm());
    } catch (error) {
      dispatch(addToast({ type: 'error', message: error.message || 'Unable to save interaction.' }));
    }
  }, [dispatch, formData]);

  const fieldClass = useCallback((field) => flashFields.includes(field) ? 'auto-filled' : '', [flashFields]);

  const toolList = useMemo(() => [
    'Log Interaction',
    'Edit Interaction',
    'Retrieve HCP Data',
    'Recommend Next Action',
    'Generate Insights'
  ], []);

  return (
    <div className="page log-page split-task-page">
      <header className="page-header">
        <div>
          <span className="eyebrow">LangGraph controlled workflow</span>
          <h1>Interaction Details</h1>
        </div>
        <div className="tool-strip" aria-label="Implemented LangGraph tools">
          {toolList.map((tool) => <span key={tool}>{tool}</span>)}
        </div>
      </header>

      {saveStatus === 'failed' && <ErrorBanner message={saveError} />}
      {chatStatus === 'failed' && <ErrorBanner message={chatError} />}

      <div className="log-layout assessment-layout">
        <section className="panel log-input-panel interaction-form-panel">
          <div className="section-heading">
            <h2>Interaction Details</h2>
            <span>{formData.confidence_score ? `${Math.round(formData.confidence_score * 100)}% AI` : 'waiting'}</span>
          </div>
          <form className="form-grid advanced-form ai-locked-form" onSubmit={submitForm}>
            <ReadOnlyField className={`span-2 ${fieldClass('hcp_name')}`} label="HCP Name" value={formData.hcp_name} />
            <ReadOnlyField className={fieldClass('interaction_type')} label="Interaction Type" value={formData.interaction_type} />
            <ReadOnlyField className={fieldClass('interaction_date')} label="Date" value={displayDate(formData.interaction_date)} />
            <ReadOnlyField className={fieldClass('duration_minutes')} label="Duration" value={`${formData.duration_minutes || 0} minutes`} />
            <ReadOnlyField className={fieldClass('sentiment')} label="Sentiment" value={formData.sentiment} />

            <div className={`field-block ${fieldClass('brochures_shared')}`}>
              <span className="field-label">Brochures Shared</span>
              <div className={`boolean-display ${formData.brochures_shared ? 'active' : ''}`}>
                {formData.brochures_shared ? 'Yes' : 'No'}
              </div>
            </div>

            <div className={`field-block ${fieldClass('topics_discussed')}`}>
              <span className="field-label">Topics</span>
              <ReadOnlyTags items={formData.topics_discussed} />
            </div>
            <div className={`field-block ${fieldClass('products_discussed')}`}>
              <span className="field-label">Products</span>
              <ReadOnlyTags items={formData.products_discussed} />
            </div>
            <div className={`field-block span-2 ${fieldClass('key_outcomes')}`}>
              <span className="field-label">Outcomes</span>
              <ReadOnlyTags items={formData.key_outcomes} />
            </div>
            <div className={`field-block span-2 ${fieldClass('next_steps')}`}>
              <span className="field-label">Next Steps</span>
              <ReadOnlyTags items={formData.next_steps} />
            </div>
            <label className={`span-2 ${fieldClass('notes')}`} htmlFor="notes">
              Notes
              <textarea id="notes" readOnly rows="6" value={formData.notes} />
            </label>
            <button
              aria-busy={isSubmitting}
              className={`btn btn-primary span-2 ${isSubmitting ? 'btn--loading' : ''}`}
              disabled={isSubmitting}
              type="submit"
            >
              {isSubmitting ? <><span className="spinner" aria-hidden="true" /> Saving...</> : 'Save AI-Filled Interaction'}
            </button>
          </form>
        </section>

        <aside className="stack ai-output-panel assistant-column">
          <section className="panel chat-panel assessment-chat">
            <div className="section-heading">
              <h2>AI Assistant</h2>
              <span>{chatResult?.intent || 'ready'}</span>
            </div>
            <div className="chat-history" aria-live="polite">
              {messages.map((message, index) => (
                <article className={`chat-bubble ${message.role}`} key={`${message.timestamp}-${index}`}>
                  <strong>{message.role === 'user' ? 'You' : 'Assistant'}</strong>
                  <p>{message.content}</p>
                  <span>{new Date(message.timestamp).toLocaleTimeString()}</span>
                </article>
              ))}
              {isProcessing && (
                <div className="typing-indicator" aria-label="Assistant is typing">
                  <span /><span /><span />
                </div>
              )}
            </div>
            <form className="chat-input" onSubmit={submitChatMessage}>
              <label className="sr-only" htmlFor="chat-message">Message</label>
              <input
                id="chat-message"
                onChange={(event) => setChatInput(event.target.value)}
                placeholder="Today I met with Dr. Smith and discussed product X efficiency..."
                value={chatInput}
              />
              <button aria-busy={isProcessing} disabled={isProcessing} type="submit">
                {isProcessing ? 'Processing' : 'Send'}
              </button>
            </form>
          </section>

          <section className="ai-panel">
            <div className="section-heading">
              <h2>AI Extracted Data</h2>
              <span>{formData.sentiment}</span>
            </div>
            {aiData ? (
              <>
                <p>{aiData.summary || formData.notes || 'The assistant updated the form.'}</p>
                <ConfidenceIndicator value={formData.confidence_score || chatResult?.confidence || 0} />
              </>
            ) : (
              <p className="muted">The assistant output appears here after it uses the LangGraph tools.</p>
            )}
          </section>

          <section className="ai-panel suggestions">
            <div className="section-heading"><h2>Next Action</h2><span>{aiRecommendations?.priority || 'medium'}</span></div>
            {aiRecommendations ? (
              <>
                <div className="suggestion-grid">
                  <div><small>Follow-up</small><strong>{aiRecommendations.next_visit || aiRecommendations.follow_up_timeline || '1 week'}</strong></div>
                  <div><small>Focus</small><strong>{aiRecommendations.focus_product || 'Portfolio update'}</strong></div>
                </div>
                <p>{aiRecommendations.strategy || 'Prepare a concise follow-up and confirm open next steps.'}</p>
              </>
            ) : (
              <p className="muted">Recommendations are generated after the Log Interaction tool runs.</p>
            )}
          </section>
        </aside>
      </div>
    </div>
  );
}

export default React.memo(LogInteraction);
