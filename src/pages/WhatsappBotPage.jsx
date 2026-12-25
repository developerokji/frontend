import React, { useState, useEffect, useRef } from 'react';
import { whatsappAPI } from '../services/api';

const QUICK_PROMPTS = [
  { label: '👋 Hi / Main Menu', text: 'Hi' },
  { label: '🚰 Hinglish: Tap Double Connection', text: 'Mujhe tap double connection karwana hai' },
  { label: '📍 Send Address (400102)', text: 'Flat 302, Sunshine Heights, Oshiwara, Mumbai - 400102' },
  { label: '🛒 View Cart', text: 'My Cart' },
  { label: '📋 My Bookings & OTP', text: 'My Bookings' },
];

const WhatsappBotPage = () => {
  const [activeTab, setActiveTab] = useState('simulator');
  const [loadingConfig, setLoadingConfig] = useState(true);
  const [savingConfig, setSavingConfig] = useState(false);
  const [togglingJourney, setTogglingJourney] = useState(false);
  const [webhookUrl, setWebhookUrl] = useState('https://dev-api.okjii.com/api/v1/whatsapp/webhook');
  const [stats, setStats] = useState({
    activeCategories: 0,
    activeSubCategories: 0,
    activeServices: 0,
    serviceablePincodes: [],
  });

  const [config, setConfig] = useState({
    isProd: false,
    accessToken: '',
    businessPhone: '',
    aiProvider: 'hybrid',
    sttProvider: 'auto',
    aiModel: 'gpt-4o-mini',
    welcomeMessage:
      'Namaste! Welcome to *OKJI Home Services*. How can I help you book a service today?',
    catalogDisplayMode: 'list',
    isEnabled: true,
    secretManager: null,
  });

  // Simulator state
  const [simPhone, setSimPhone] = useState('8556855885');
  const [simName, setSimName] = useState('Manish (WhatsApp)');
  const [sendToMeta, setSendToMeta] = useState(false);
  const [inputText, setInputText] = useState('');
  const [sendingMsg, setSendingMsg] = useState(false);
  const [messages, setMessages] = useState([]);
  const [openListModal, setOpenListModal] = useState(null);

  // Customer sessions list
  const [sessions, setSessions] = useState([]);
  const [loadingSessions, setLoadingSessions] = useState(false);
  const [toast, setToast] = useState(null);

  const chatEndRef = useRef(null);

  const showToast = (msg, type = 'success') => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 3500);
  };

  const loadConfigAndSessions = async () => {
    setLoadingConfig(true);
    try {
      const [cfgRes, sessRes] = await Promise.all([
        whatsappAPI.getConfig(),
        whatsappAPI.listSessions(),
      ]);
      if (cfgRes?.config) {
        setConfig(cfgRes.config);
      }
      if (cfgRes?.webhookUrl) {
        setWebhookUrl(cfgRes.webhookUrl);
      }
      if (cfgRes?.stats) {
        setStats(cfgRes.stats);
      }
      if (Array.isArray(sessRes)) {
        setSessions(sessRes);
      }
    } catch (err) {
      console.error('Failed to load WhatsApp config:', err);
    } finally {
      setLoadingConfig(false);
    }
  };

  const loadTranscriptForPhone = async (rawPhone) => {
    const digits = String(rawPhone || '').replace(/\D/g, '');
    if (!digits) return;
    const waId = digits.length === 10 ? `91${digits}` : digits;
    try {
      const msgs = await whatsappAPI.getSessionMessages(waId);
      setMessages(Array.isArray(msgs) ? msgs : []);
    } catch {
      setMessages([]);
    }
  };

  useEffect(() => {
    loadConfigAndSessions();
    loadTranscriptForPhone(simPhone);
  }, []);

  useEffect(() => {
    if (chatEndRef.current) {
      chatEndRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages]);

  const handleToggleJourney = async (nextEnabled) => {
    setTogglingJourney(true);
    try {
      const updated = await whatsappAPI.toggleJourney(nextEnabled);
      setConfig(updated);
      showToast(
        nextEnabled
          ? 'WhatsApp Booking Journey is now ON (Active)!'
          : 'WhatsApp Booking Journey is now OFF (Disabled)!',
        nextEnabled ? 'success' : 'warning',
      );
    } catch (err) {
      showToast(err.message || 'Failed to toggle WhatsApp Journey', 'danger');
    } finally {
      setTogglingJourney(false);
    }
  };

  const handleChangeDisplayMode = async (nextMode) => {
    try {
      const updated = await whatsappAPI.updateConfig({
        ...config,
        catalogDisplayMode: nextMode,
      });
      setConfig(updated);
      const label =
        nextMode === 'option1'
          ? 'Option 1 (Image Header + List)'
          : nextMode === 'option2'
            ? 'Option 2 (Visual Image Cards)'
            : 'Compact Text List';
      showToast(`Catalog Display Mode switched to: ${label}`, 'info');
    } catch (err) {
      showToast(err.message || 'Failed to switch display mode', 'danger');
    }
  };

  const handleSaveConfig = async (e) => {
    e.preventDefault();
    setSavingConfig(true);
    try {
      const updated = await whatsappAPI.updateConfig(config);
      setConfig(updated);
      showToast('WhatsApp & AI Assistant settings saved!', 'success');
    } catch (err) {
      showToast(err.message || 'Failed to save configuration', 'danger');
    } finally {
      setSavingConfig(false);
    }
  };

  const handleSendSimulated = async ({
    text = '',
    interactiveId = null,
    interactiveTitle = null,
  }) => {
    if (sendingMsg) return;
    if (!text.trim() && !interactiveId) return;

    setSendingMsg(true);
    try {
      const res = await whatsappAPI.simulateMessage({
        phone: simPhone,
        profileName: simName,
        messageType: interactiveId ? 'interactive' : 'text',
        text: text.trim(),
        interactiveId,
        interactiveTitle,
        sendToMeta,
      });

      if (Array.isArray(res?.transcript)) {
        setMessages(res.transcript);
      }
      setInputText('');
      setOpenListModal(null);

      // Refresh sessions list in background
      whatsappAPI.listSessions().then((s) => Array.isArray(s) && setSessions(s)).catch(() => {});
    } catch (err) {
      showToast(err.message || 'Failed to process WhatsApp message', 'danger');
    } finally {
      setSendingMsg(false);
    }
  };

  const handleResetChat = async () => {
    const digits = String(simPhone || '').replace(/\D/g, '');
    const waId = digits.length === 10 ? `91${digits}` : digits;
    try {
      await whatsappAPI.clearSession(waId);
      setMessages([]);
      showToast('Conversation reset! Send "Hi" to start fresh.', 'info');
    } catch (err) {
      showToast('Failed to reset chat', 'danger');
    }
  };

  const copyToClipboard = (val, label) => {
    navigator.clipboard.writeText(val);
    showToast(`${label} copied to clipboard!`, 'info');
  };

  // Format WhatsApp bold/italic markdown for preview
  const formatWaText = (raw = '') => {
    return String(raw).split('\n').map((line, i) => (
      <React.Fragment key={i}>
        {line}
        <br />
      </React.Fragment>
    ));
  };

  return (
    <div className="container-fluid py-3">
      {toast && (
        <div
          className={`alert alert-${toast.type} shadow-sm position-fixed top-0 end-0 m-3`}
          style={{ zIndex: 2050, minWidth: 280 }}
        >
          {toast.msg}
        </div>
      )}

      {/* Header */}
      <div className="d-flex flex-wrap justify-content-between align-items-center mb-3 gap-2">
        <div>
          <h4 className="mb-1 fw-bold d-flex align-items-center gap-2">
            <i className="bi bi-whatsapp text-success fs-3"></i>
            WhatsApp + AI End-to-End Booking Assistant
          </h4>
          <p className="text-muted mb-0 small">
            Direct Meta WhatsApp Cloud API v21.0 • AI Hinglish/English Service Discovery • Instant
            Cashfree UPI Checkout • Real-Time Partner Broadcast
          </p>
        </div>

        <div className="d-flex gap-2">
          <button
            type="button"
            className={`btn btn-sm ${
              activeTab === 'simulator' ? 'btn-success' : 'btn-outline-secondary'
            }`}
            onClick={() => setActiveTab('simulator')}
          >
            <i className="bi bi-phone me-1"></i> Live Booking Simulator
          </button>
          <button
            type="button"
            className={`btn btn-sm ${
              activeTab === 'config' ? 'btn-success' : 'btn-outline-secondary'
            }`}
            onClick={() => setActiveTab('config')}
          >
            <i className="bi bi-gear me-1"></i> Meta API & AI Config
          </button>
          <button
            type="button"
            className={`btn btn-sm ${
              activeTab === 'sessions' ? 'btn-success' : 'btn-outline-secondary'
            }`}
            onClick={() => {
              setActiveTab('sessions');
              setLoadingSessions(true);
              whatsappAPI
                .listSessions()
                .then((s) => Array.isArray(s) && setSessions(s))
                .finally(() => setLoadingSessions(false));
            }}
          >
            <i className="bi bi-chat-dots me-1"></i> Customer Chats ({sessions.length})
          </button>
        </div>
      </div>

      {/* Master ON / OFF Control Banner */}
      <div
        className={`card border-0 shadow-sm mb-3 ${
          config.isEnabled ? 'border-start border-success border-4' : 'border-start border-secondary border-4'
        }`}
      >
        <div className="card-body py-3 px-3 d-flex flex-wrap justify-content-between align-items-center gap-3">
          <div className="d-flex align-items-center gap-3">
            <div
              className={`rounded-circle d-flex align-items-center justify-content-center ${
                config.isEnabled ? 'bg-success text-white' : 'bg-secondary text-white'
              }`}
              style={{ width: 46, height: 46, fontSize: 22 }}
            >
              <i className={`bi ${config.isEnabled ? 'bi-whatsapp' : 'bi-slash-circle'}`}></i>
            </div>
            <div>
              <div className="d-flex align-items-center gap-2">
                <h6 className="mb-0 fw-bold">WhatsApp Customer Booking Journey</h6>
                <span
                  className={`badge ${
                    config.isEnabled ? 'bg-success' : 'bg-secondary'
                  }`}
                >
                  {config.isEnabled ? 'ON (ACTIVE)' : 'OFF (DISABLED)'}
                </span>
              </div>
              <div className="text-muted small mt-1">
                {config.isEnabled
                  ? 'Active: Customers can book services on WhatsApp, pay via Cashfree link, and receive real-time Partner & OTP updates.'
                  : 'Paused: Incoming WhatsApp webhooks, payment links, and WhatsApp order notifications are turned OFF. Normal mobile apps work as usual.'}
              </div>
            </div>
          </div>

          <div className="d-flex flex-wrap align-items-center gap-3">
            {/* 3-Mode Catalog Display Selector */}
            <div className="d-flex align-items-center gap-2 bg-light border rounded-3 px-2 py-1">
              <span className="small fw-semibold text-muted ms-1">
                <i className="bi bi-card-image me-1 text-primary"></i>
                Catalog Style:
              </span>
              <div className="btn-group btn-group-sm" role="group" aria-label="Catalog Display Mode">
                <button
                  type="button"
                  className={`btn ${
                    (config.catalogDisplayMode || 'list') === 'list'
                      ? 'btn-primary fw-semibold'
                      : 'btn-outline-secondary'
                  }`}
                  onClick={() => handleChangeDisplayMode('list')}
                  title="Compact popup text list (Name & Price)"
                >
                  📋 Text List
                </button>
                <button
                  type="button"
                  className={`btn ${
                    config.catalogDisplayMode === 'option1'
                      ? 'btn-primary fw-semibold'
                      : 'btn-outline-secondary'
                  }`}
                  onClick={() => handleChangeDisplayMode('option1')}
                  title="Option 1: Category/Sub-Category Image Banner + List & Service Image on Cart"
                >
                  🖼️ Option 1 (Banner + List)
                </button>
                <button
                  type="button"
                  className={`btn ${
                    config.catalogDisplayMode === 'option2'
                      ? 'btn-primary fw-semibold'
                      : 'btn-outline-secondary'
                  }`}
                  onClick={() => handleChangeDisplayMode('option2')}
                  title="Option 2: Visual Image + Button Cards for every Category, Sub-Category & Service"
                >
                  🗂️ Option 2 (Visual Cards)
                </button>
              </div>
            </div>

            <button
              type="button"
              disabled={togglingJourney}
              className={`btn fw-bold px-4 ${
                config.isEnabled ? 'btn-outline-danger' : 'btn-success'
              }`}
              onClick={() => handleToggleJourney(!config.isEnabled)}
            >
              {togglingJourney ? (
                <span className="spinner-border spinner-border-sm me-2"></span>
              ) : (
                <i
                  className={`bi ${
                    config.isEnabled ? 'bi-power' : 'bi-play-circle-fill'
                  } me-2`}
                ></i>
              )}
              {config.isEnabled ? 'Turn OFF WhatsApp Journey' : 'Turn ON WhatsApp Journey'}
            </button>
          </div>
        </div>
      </div>

      {/* KPI / Status Strip */}
      <div className="row g-3 mb-3">
        <div className="col-md-3">
          <div className="card border-0 shadow-sm h-100">
            <div className="card-body py-2 px-3 d-flex align-items-center justify-content-between">
              <div>
                <div className="text-muted small">Meta Cloud API Status</div>
                <div className="fw-bold">
                  {(config.secretManager?.configuredKeys?.WHATSAPP_PHONE_NUMBER_ID &&
                    config.secretManager?.configuredKeys?.WHATSAPP_ACCESS_TOKEN) ||
                  (config.phoneNumberId && config.accessToken) ? (
                    <span className="text-success">● Connected (Direct API)</span>
                  ) : (
                    <span className="text-primary">● Simulator Ready (Add Meta Keys for Live)</span>
                  )}
                </div>
              </div>
              <i className="bi bi-cloud-check fs-4 text-success"></i>
            </div>
          </div>
        </div>
        <div className="col-md-3">
          <div className="card border-0 shadow-sm h-100">
            <div className="card-body py-2 px-3 d-flex align-items-center justify-content-between">
              <div>
                <div className="text-muted small">AI NLP Engine</div>
                <div className="fw-bold text-capitalize">
                  {config.aiProvider === 'hybrid'
                    ? 'Hybrid (LLM + Hinglish NLP)'
                    : config.aiProvider}
                </div>
              </div>
              <i className="bi bi-robot fs-4 text-primary"></i>
            </div>
          </div>
        </div>
        <div className="col-md-3">
          <div className="card border-0 shadow-sm h-100">
            <div className="card-body py-2 px-3 d-flex align-items-center justify-content-between">
              <div>
                <div className="text-muted small">Active Catalog Indexed</div>
                <div className="fw-bold">
                  {stats.activeServices} Services / {stats.activeCategories} Categories
                </div>
              </div>
              <i className="bi bi-grid fs-4 text-info"></i>
            </div>
          </div>
        </div>
        <div className="col-md-3">
          <div className="card border-0 shadow-sm h-100">
            <div className="card-body py-2 px-3 d-flex align-items-center justify-content-between">
              <div>
                <div className="text-muted small">Serviceable Pincodes</div>
                <div className="fw-bold text-truncate" style={{ maxWidth: 180 }}>
                  {stats.serviceablePincodes?.join(', ') || '400102'}
                </div>
              </div>
              <i className="bi bi-geo-alt fs-4 text-danger"></i>
            </div>
          </div>
        </div>
      </div>

      {/* TAB 1: LIVE WHATSAPP BOOKING SIMULATOR */}
      {activeTab === 'simulator' && (
        <div className="row g-3">
          {/* Left Panel: Controls & End-to-End Flow Guide */}
          <div className="col-lg-5">
            <div className="card border-0 shadow-sm mb-3">
              <div className="card-header bg-white fw-bold">
                <i className="bi bi-Sliders me-2 text-success"></i>
                Test Customer Profile
              </div>
              <div className="card-body">
                <div className="row g-2 mb-2">
                  <div className="col-sm-6">
                    <label className="form-label small text-muted mb-1">
                      Customer WhatsApp Phone
                    </label>
                    <div className="input-group input-group-sm">
                      <span className="input-group-text">+91</span>
                      <input
                        type="text"
                        className="form-control"
                        value={simPhone}
                        onChange={(e) => setSimPhone(e.target.value)}
                        onBlur={() => loadTranscriptForPhone(simPhone)}
                        placeholder="10-digit mobile"
                      />
                    </div>
                  </div>
                  <div className="col-sm-6">
                    <label className="form-label small text-muted mb-1">Profile Name</label>
                    <input
                      type="text"
                      className="form-control form-control-sm"
                      value={simName}
                      onChange={(e) => setSimName(e.target.value)}
                    />
                  </div>
                </div>

                <div className="d-flex justify-content-between align-items-center mt-2 pt-2 border-top">
                  <div className="form-check form-switch mb-0">
                    <input
                      className="form-check-input"
                      type="checkbox"
                      id="sendToMetaSwitch"
                      checked={sendToMeta}
                      onChange={(e) => setSendToMeta(e.target.checked)}
                    />
                    <label className="form-check-label small" htmlFor="sendToMetaSwitch">
                      Also dispatch via Meta Cloud API to phone
                    </label>
                  </div>
                  <button
                    type="button"
                    className="btn btn-outline-danger btn-sm"
                    onClick={handleResetChat}
                  >
                    <i className="bi bi-trash me-1"></i>Reset Chat
                  </button>
                </div>
              </div>
            </div>

            <div className="card border-0 shadow-sm mb-3">
              <div className="card-header bg-white fw-bold">
                <i className="bi bi-lightning-charge me-2 text-warning"></i>
                1-Click Quick Prompts (Try End-to-End Flow)
              </div>
              <div className="card-body">
                <div className="d-flex flex-wrap gap-2">
                  {QUICK_PROMPTS.map((q, idx) => (
                    <button
                      key={idx}
                      type="button"
                      className="btn btn-sm btn-outline-success"
                      disabled={sendingMsg}
                      onClick={() => handleSendSimulated({ text: q.text })}
                    >
                      {q.label}
                    </button>
                  ))}
                </div>
                <hr />
                <div className="small text-muted">
                  <strong>How the End-to-End WhatsApp Customer Journey Works:</strong>
                  <ol className="mb-0 ps-3 mt-1">
                    <li>
                      <strong>Auto-Account Creation:</strong> Customer sends <em>"Hi"</em> or a
                      Hinglish request — their phone number is automatically registered/linked in{' '}
                      <code>users</code>.
                    </li>
                    <li>
                      <strong>AI & Interactive Catalog:</strong> Customer browses categories/services
                      via interactive lists OR types natural language (e.g.,{' '}
                      <em>"Mujhe tap double connection karwana hai"</em>) to add items to their cart.
                    </li>
                    <li>
                      <strong>Pincode & Address Check:</strong> Bot verifies their 6-digit pincode
                      against serviceable <code>localities</code> (e.g.{' '}
                      <code>{stats.serviceablePincodes?.[0] || '400102'}</code>) and saves the
                      address.
                    </li>
                    <li>
                      <strong>Date & Slot Selection:</strong> Customer taps an available date and
                      time slot (9 AM – 5 PM).
                    </li>
                    <li>
                      <strong>Instant Cashfree Payment Link:</strong> Booking is created in{' '}
                      <code>bookings</code> and a clickable payment link is sent in WhatsApp.
                    </li>
                    <li>
                      <strong>Partner Broadcast & 30s Beep:</strong> As soon as payment is completed,
                      the customer gets a WhatsApp confirmation and eligible OKJI Partners receive
                      the 30-second broadcast alert!
                    </li>
                  </ol>
                </div>
              </div>
            </div>
          </div>

          {/* Right Panel: Authentic WhatsApp Mobile Chat Frame */}
          <div className="col-lg-7">
            <div
              className="card border-0 shadow overflow-hidden mx-auto"
              style={{ maxWidth: 520, borderRadius: 20 }}
            >
              {/* WhatsApp Top Bar */}
              <div
                className="d-flex align-items-center justify-content-between px-3 py-2 text-white"
                style={{ backgroundColor: '#075E54' }}
              >
                <div className="d-flex align-items-center gap-2">
                  <div
                    className="rounded-circle bg-white text-success d-flex align-items-center justify-content-center fw-bold"
                    style={{ width: 38, height: 38 }}
                  >
                    OKJI
                  </div>
                  <div>
                    <div className="fw-bold d-flex align-items-center gap-1" style={{ fontSize: 15 }}>
                      OKJI Home Services AI
                      <i className="bi bi-patch-check-fill text-info small"></i>
                    </div>
                    <div style={{ fontSize: 11, opacity: 0.85 }}>
                      Official Business Account • Online
                    </div>
                  </div>
                </div>
                <span className="badge bg-light text-dark">+91 {simPhone}</span>
              </div>

              {/* WhatsApp Chat Wallpaper & Messages */}
              <div
                className="p-3 overflow-auto"
                style={{
                  height: 490,
                  backgroundColor: '#ECE5DD',
                  backgroundImage:
                    'radial-gradient(rgba(0,0,0,0.04) 1px, transparent 0)',
                  backgroundSize: '18px 18px',
                }}
              >
                {messages.length === 0 && (
                  <div className="text-center my-5">
                    <span
                      className="badge text-dark px-3 py-2 shadow-sm"
                      style={{ backgroundColor: '#FFF9C4', fontWeight: 500 }}
                    >
                      🔒 Messages are end-to-end encrypted. Click <b>"👋 Hi / Main Menu"</b> or type
                      below to start booking!
                    </span>
                  </div>
                )}

                {messages.map((m, idx) => {
                  const isInbound = m.direction === 'inbound';
                  const p = m.payload || {};

                  return (
                    <div
                      key={m.id || idx}
                      className={`d-flex flex-column mb-3 ${
                        isInbound ? 'align-items-end' : 'align-items-start'
                      }`}
                    >
                      <div
                        className="shadow-sm px-3 py-2"
                        style={{
                          maxWidth: '85%',
                          borderRadius: 12,
                          backgroundColor: isInbound ? '#DCF8C6' : '#FFFFFF',
                          borderTopRightRadius: isInbound ? 2 : 12,
                          borderTopLeftRadius: !isInbound ? 2 : 12,
                          fontSize: 13.5,
                        }}
                      >
                        {!isInbound && p.headerImageUrl && (
                          <div className="mb-2 overflow-hidden rounded" style={{ maxHeight: 165 }}>
                            <img
                              src={p.headerImageUrl}
                              alt={p.headerText || 'Service'}
                              className="w-100"
                              style={{ objectFit: 'cover', maxHeight: 165, borderRadius: 8 }}
                            />
                          </div>
                        )}

                        {!isInbound && p.headerText && (
                          <div className="fw-bold text-dark mb-1 border-bottom pb-1">
                            {p.headerText}
                          </div>
                        )}

                        <div className="text-dark" style={{ lineHeight: 1.45 }}>
                          {formatWaText(p.bodyText || m.content)}
                        </div>

                        {!isInbound && p.footerText && (
                          <div className="text-muted mt-1" style={{ fontSize: 11 }}>
                            {p.footerText}
                          </div>
                        )}

                        <div
                          className="text-end text-muted mt-1"
                          style={{ fontSize: 10 }}
                        >
                          {m.createdAt
                            ? new Date(m.createdAt).toLocaleTimeString([], {
                                hour: '2-digit',
                                minute: '2-digit',
                              })
                            : 'Just now'}{' '}
                          {isInbound && <i className="bi bi-check2-all text-primary"></i>}
                        </div>
                      </div>

                      {/* Interactive Reply Buttons (Outbound) */}
                      {!isInbound && p.kind === 'buttons' && Array.isArray(p.buttons) && (
                        <div className="d-flex flex-wrap gap-1 mt-1" style={{ maxWidth: '85%' }}>
                          {p.buttons.map((btn) => (
                            <button
                              key={btn.id}
                              type="button"
                              disabled={sendingMsg}
                              className="btn btn-sm bg-white text-primary fw-semibold shadow-sm border"
                              style={{ borderRadius: 10, fontSize: 12.5 }}
                              onClick={() =>
                                handleSendSimulated({
                                  interactiveId: btn.id,
                                  interactiveTitle: btn.title,
                                })
                              }
                            >
                              <i className="bi bi-reply me-1"></i>
                              {btn.title}
                            </button>
                          ))}
                        </div>
                      )}

                      {/* Interactive List Button (Outbound) */}
                      {!isInbound && p.kind === 'list' && Array.isArray(p.sections) && (
                        <div className="mt-1" style={{ width: '85%' }}>
                          <button
                            type="button"
                            className="btn btn-sm bg-white text-success fw-bold w-100 shadow-sm border py-2"
                            style={{ borderRadius: 10 }}
                            onClick={() => setOpenListModal(p)}
                          >
                            <i className="bi bi-list-ul me-2"></i>
                            {p.buttonText || 'Select Option'}
                          </button>
                        </div>
                      )}

                      {/* Interactive CTA URL Button (Cashfree Payment Link) */}
                      {!isInbound && p.kind === 'cta_url' && p.url && (
                        <div className="mt-1" style={{ width: '85%' }}>
                          <a
                            href={p.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="btn btn-sm btn-success fw-bold w-100 shadow-sm py-2"
                            style={{ borderRadius: 10 }}
                          >
                            <i className="bi bi-box-arrow-up-right me-2"></i>
                            {p.displayText || 'Pay Now'}
                          </a>
                        </div>
                      )}
                    </div>
                  );
                })}
                <div ref={chatEndRef} />
              </div>

              {/* WhatsApp Bottom Input Bar */}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  handleSendSimulated({ text: inputText });
                }}
                className="d-flex align-items-center gap-2 p-2 bg-light border-top"
              >
                <input
                  type="text"
                  className="form-control rounded-pill border-0 shadow-sm px-3"
                  placeholder="Type a message in English or Hinglish..."
                  value={inputText}
                  onChange={(e) => setInputText(e.target.value)}
                  disabled={sendingMsg}
                />
                <button
                  type="submit"
                  className="btn btn-success rounded-circle d-flex align-items-center justify-content-center"
                  style={{ width: 40, height: 40 }}
                  disabled={sendingMsg || !inputText.trim()}
                >
                  {sendingMsg ? (
                    <span className="spinner-border spinner-border-sm"></span>
                  ) : (
                    <i className="bi bi-send-fill"></i>
                  )}
                </button>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* Interactive List Modal (Simulates WhatsApp Native Bottom Sheet List) */}
      {openListModal && (
        <div
          className="modal d-block"
          style={{ backgroundColor: 'rgba(0,0,0,0.5)', zIndex: 2000 }}
          onClick={() => setOpenListModal(null)}
        >
          <div
            className="modal-dialog modal-dialog-centered modal-dialog-scrollable"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="modal-content" style={{ borderRadius: 16 }}>
              <div className="modal-header bg-success text-white">
                <h6 className="modal-title fw-bold">
                  {openListModal.headerText || openListModal.buttonText || 'Select an Option'}
                </h6>
                <button
                  type="button"
                  className="btn-close btn-close-white"
                  onClick={() => setOpenListModal(null)}
                ></button>
              </div>
              <div className="modal-body p-0">
                {(openListModal.sections || []).map((sec, sIdx) => (
                  <div key={sIdx}>
                    <div className="bg-light px-3 py-2 small fw-bold text-uppercase text-muted border-bottom">
                      {sec.title}
                    </div>
                    <div className="list-group list-group-flush">
                      {(sec.rows || []).map((row) => (
                        <button
                          key={row.id}
                          type="button"
                          className="list-group-item list-group-item-action d-flex justify-content-between align-items-center py-3"
                          onClick={() =>
                            handleSendSimulated({
                              interactiveId: row.id,
                              interactiveTitle: row.title,
                            })
                          }
                        >
                          <div>
                            <div className="fw-semibold text-dark">{row.title}</div>
                            {row.description && (
                              <div className="small text-muted">{row.description}</div>
                            )}
                          </div>
                          <i className="bi bi-chevron-right text-muted"></i>
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: META CLOUD API & AI CONFIGURATION */}
      {activeTab === 'config' && (
        <div className="row g-3">
          <div className="col-lg-7">
            <form onSubmit={handleSaveConfig} className="card border-0 shadow-sm">
              <div className="card-header bg-white fw-bold d-flex justify-content-between align-items-center">
                <span>
                  <i className="bi bi-sliders me-2 text-success"></i>
                  Direct Meta WhatsApp Cloud API & AI Credentials
                </span>
                <div className="form-check form-switch mb-0">
                  <input
                    className="form-check-input"
                    type="checkbox"
                    id="enableBotSwitch"
                    checked={Boolean(config.isEnabled)}
                    onChange={(e) => setConfig({ ...config, isEnabled: e.target.checked })}
                  />
                  <label className="form-check-label small" htmlFor="enableBotSwitch">
                    Bot Enabled
                  </label>
                </div>
              </div>
              <div className="card-body">
                <div className="alert alert-light border small mb-3">
                  <i className="bi bi-shield-lock-fill text-success me-2"></i>
                  <strong>Zero API Keys in Database:</strong> Meta WhatsApp Cloud API tokens and
                  OpenAI/Gemini keys are loaded once on server startup from{' '}
                  <strong>AWS Secrets Manager</strong> into the in-memory cache. Only your bot
                  switches, catalog mode, AI mode, and greeting are stored in MySQL.
                </div>

                <h6 className="fw-bold text-success mb-2">1. Meta WhatsApp Cloud API (Graph v21.0)</h6>
                <div className="row g-2 mb-3">
                  {[
                    { key: 'WHATSAPP_PHONE_NUMBER_ID', label: 'Meta Phone Number ID' },
                    { key: 'WHATSAPP_WABA_ID', label: 'WhatsApp Business (WABA) ID' },
                    ...(config.isProd
                      ? [{ key: 'WHATSAPP_ACCESS_TOKEN', label: 'System User Access Token' }]
                      : []),
                    { key: 'WHATSAPP_VERIFY_TOKEN', label: 'Webhook Verify Token' },
                  ].map((item) => {
                    const loaded = Boolean(
                      config.secretManager?.configuredKeys?.[item.key]
                    );
                    return (
                      <div className="col-md-6" key={item.key}>
                        <div className="p-2 px-3 rounded-2 border bg-light h-100">
                          <div className="d-flex justify-content-between align-items-center gap-2 mb-1">
                            <span className="fw-semibold small text-dark">{item.label}</span>
                            <span
                              className={`badge flex-shrink-0 ${
                                loaded
                                  ? 'bg-success-subtle text-success border border-success'
                                  : 'bg-warning-subtle text-dark border border-warning'
                              }`}
                            >
                              {loaded ? '🔒 Cached' : '⚠️ Not Set'}
                            </span>
                          </div>
                          <code className="small text-muted d-block text-break">{item.key}</code>
                        </div>
                      </div>
                    );
                  })}

                  {/* On DEV (!isProd), allow updating the 1-hr temporary Meta Access Token directly in DB */}
                  {!config.isProd && (
                    <div className="col-md-12 mt-2">
                      <label className="form-label small fw-semibold d-flex align-items-center justify-content-between">
                        <span>
                          Meta Access Token{' '}
                          <span className="badge bg-warning text-dark ms-1">
                            DEV Only — Stored in DB (1-hr Temporary Token)
                          </span>
                        </span>
                        <small className="text-muted fw-normal">
                          On Prod, this uses <code>WHATSAPP_ACCESS_TOKEN</code> from Secret Manager
                        </small>
                      </label>
                      <input
                        type="text"
                        className="form-control font-monospace small"
                        placeholder="Paste temporary Meta Access Token (EAAG...)"
                        value={config.accessToken || ''}
                        onChange={(e) => setConfig({ ...config, accessToken: e.target.value })}
                      />
                    </div>
                  )}

                  <div className="col-md-12 mt-2">
                    <label className="form-label small fw-semibold">
                      Business WhatsApp Phone (with country code)
                    </label>
                    <input
                      type="text"
                      className="form-control"
                      placeholder="e.g. 918556855885"
                      value={config.businessPhone || ''}
                      onChange={(e) => setConfig({ ...config, businessPhone: e.target.value })}
                    />
                  </div>
                </div>

                <hr />
                <h6 className="fw-bold text-primary mb-2">
                  2. Conversational AI &amp; Voice Note STT (OpenAI / Gemini / Sarvam / Deepgram)
                </h6>
                <div className="row g-3 mb-3">
                  <div className="col-md-4">
                    <label className="form-label small fw-semibold">AI Chat Provider</label>
                    <select
                      className="form-select"
                      value={config.aiProvider || 'hybrid'}
                      onChange={(e) => setConfig({ ...config, aiProvider: e.target.value })}
                    >
                      <option value="hybrid">
                        Hybrid (LLM + Built-in Hinglish NLP)
                      </option>
                      <option value="sarvam">Sarvam AI (sarvam-m Indian LLM)</option>
                      <option value="openai">OpenAI (GPT-4o-mini)</option>
                      <option value="gemini">Google Gemini (Gemini 1.5 Flash)</option>
                    </select>
                  </div>
                  <div className="col-md-4">
                    <label className="form-label small fw-semibold">Voice Note STT Provider</label>
                    <select
                      className="form-select"
                      value={config.sttProvider || 'auto'}
                      onChange={(e) => setConfig({ ...config, sttProvider: e.target.value })}
                    >
                      <option value="auto">Auto (Sarvam &rarr; Deepgram &rarr; Whisper &rarr; Gemini)</option>
                      <option value="sarvam">Sarvam AI (saaras:v2 Hindi/Hinglish STT)</option>
                      <option value="deepgram">Deepgram (Nova-2 Fast STT)</option>
                      <option value="openai">OpenAI Whisper (whisper-1)</option>
                      <option value="gemini">Google Gemini Audio</option>
                    </select>
                  </div>
                  <div className="col-md-4">
                    <label className="form-label small fw-semibold">LLM Model Name</label>
                    <input
                      type="text"
                      className="form-control"
                      placeholder="gpt-4o-mini, gemini-1.5-flash, sarvam-m"
                      value={config.aiModel || ''}
                      onChange={(e) => setConfig({ ...config, aiModel: e.target.value })}
                    />
                  </div>
                  {[
                    { key: 'SARVAM_API_KEY', label: 'Sarvam AI Key (STT + LLM)' },
                    { key: 'DEEPGRAM_API_KEY', label: 'Deepgram Key (Nova-2 STT)' },
                    { key: 'OPENAI_API_KEY', label: 'OpenAI Key (GPT + Whisper)' },
                    { key: 'GEMINI_API_KEY', label: 'Google Gemini Key' },
                  ].map((item) => {
                    const loaded = Boolean(
                      config.secretManager?.configuredKeys?.[item.key]
                    );
                    return (
                      <div className="col-md-6" key={item.key}>
                        <div className="p-2 px-3 rounded-2 border bg-light h-100">
                          <div className="d-flex justify-content-between align-items-center gap-2 mb-1">
                            <span className="fw-semibold small text-dark">{item.label}</span>
                            <span
                              className={`badge flex-shrink-0 ${
                                loaded
                                  ? 'bg-success-subtle text-success border border-success'
                                  : 'bg-secondary-subtle text-secondary border'
                              }`}
                            >
                              {loaded ? '🔒 Cached' : 'Optional'}
                            </span>
                          </div>
                          <code className="small text-muted d-block text-break">{item.key}</code>
                        </div>
                      </div>
                    );
                  })}
                  <div className="col-md-12">
                    <label className="form-label small fw-semibold">Welcome Greeting Message</label>
                    <textarea
                      className="form-control"
                      rows={2}
                      value={config.welcomeMessage || ''}
                      onChange={(e) => setConfig({ ...config, welcomeMessage: e.target.value })}
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  className="btn btn-success fw-semibold px-4"
                  disabled={savingConfig}
                >
                  {savingConfig ? 'Saving...' : 'Save WhatsApp & AI Configuration'}
                </button>
              </div>
            </form>
          </div>

          <div className="col-lg-5">
            <div className="card border-0 shadow-sm mb-3">
              <div className="card-header bg-white fw-bold">
                <i className="bi bi-link-45deg me-1 text-primary"></i>
                Meta Developer Portal Webhook Setup
              </div>
              <div className="card-body">
                <label className="form-label small text-muted mb-1">
                  Callback URL (Paste in Meta App &rarr; WhatsApp &rarr; Configuration)
                </label>
                <div className="input-group input-group-sm mb-3">
                  <input type="text" className="form-control bg-light" readOnly value={webhookUrl} />
                  <button
                    type="button"
                    className="btn btn-outline-primary"
                    onClick={() => copyToClipboard(webhookUrl, 'Webhook URL')}
                  >
                    Copy
                  </button>
                </div>

                <label className="form-label small text-muted mb-1">Verify Token</label>
                <div className="input-group input-group-sm mb-3">
                  <input
                    type="text"
                    className="form-control bg-light"
                    readOnly
                    value={config.verifyToken || 'okji_whatsapp_verify_2026'}
                  />
                  <button
                    type="button"
                    className="btn btn-outline-primary"
                    onClick={() =>
                      copyToClipboard(
                        config.verifyToken || 'okji_whatsapp_verify_2026',
                        'Verify Token',
                      )
                    }
                  >
                    Copy
                  </button>
                </div>

                <div className="alert alert-info small mb-0">
                  <strong>Quick Meta Setup Steps:</strong>
                  <ol className="mb-0 ps-3 mt-1">
                    <li>
                      Open <code>developers.facebook.com</code> &rarr; Your App &rarr;{' '}
                      <strong>WhatsApp &rarr; API Setup</strong>.
                    </li>
                    <li>
                      Copy <strong>Phone Number ID</strong> and <strong>Access Token</strong> and
                      paste them on the left.
                    </li>
                    <li>
                      Go to <strong>WhatsApp &rarr; Configuration</strong>, click{' '}
                      <strong>Edit</strong> on Webhook, paste the Callback URL &amp; Verify Token
                      above, and subscribe to the <code>messages</code> webhook field.
                    </li>
                  </ol>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: LIVE CUSTOMER SESSIONS */}
      {activeTab === 'sessions' && (
        <div className="card border-0 shadow-sm">
          <div className="card-header bg-white fw-bold d-flex justify-content-between align-items-center">
            <span>Customer WhatsApp Sessions</span>
            <button
              type="button"
              className="btn btn-sm btn-outline-secondary"
              onClick={() => {
                setLoadingSessions(true);
                whatsappAPI
                  .listSessions()
                  .then((s) => Array.isArray(s) && setSessions(s))
                  .finally(() => setLoadingSessions(false));
              }}
            >
              <i className="bi bi-arrow-clockwise me-1"></i>Refresh
            </button>
          </div>
          <div className="card-body p-0">
            <div className="table-responsive">
              <table className="table table-hover align-middle mb-0">
                <thead className="table-light">
                  <tr>
                    <th>Customer</th>
                    <th>Phone</th>
                    <th>Current Journey Step</th>
                    <th>Last Message</th>
                    <th>Updated At</th>
                    <th className="text-end">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {sessions.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="text-center text-muted py-4">
                        {loadingSessions
                          ? 'Loading sessions...'
                          : 'No WhatsApp sessions yet. Use the Live Simulator to test!'}
                      </td>
                    </tr>
                  ) : (
                    sessions.map((s) => (
                      <tr key={s.id}>
                        <td className="fw-semibold">{s.customerName || 'WhatsApp User'}</td>
                        <td>+{s.waId}</td>
                        <td>
                          <span className="badge bg-info text-dark">{s.currentStep}</span>
                        </td>
                        <td className="text-truncate" style={{ maxWidth: 280 }}>
                          {s.lastMessage || '—'}
                        </td>
                        <td className="small text-muted">
                          {s.lastMessageAt ? new Date(s.lastMessageAt).toLocaleString() : '—'}
                        </td>
                        <td className="text-end">
                          <button
                            type="button"
                            className="btn btn-sm btn-outline-success"
                            onClick={() => {
                              setSimPhone(s.phone || s.waId);
                              setSimName(s.customerName || 'Customer');
                              loadTranscriptForPhone(s.waId);
                              setActiveTab('simulator');
                            }}
                          >
                            Open Chat
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default WhatsappBotPage;
