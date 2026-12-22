import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { settingsAPI, receiptAPI } from '../services/api';
import { usePermissions } from '../utils/auth';

const DEFAULT_ENUMS = {
  server: ['dev', 'pro'],
  SERVER_TYPE: ['development', 'production'],
  OTP_PROVIDER: ['MSG91', 'MOCK'],
  MAINTENANCE_TYPE: ['false', 'true'],
};

const ENUM_OPTION_LABELS = {
  server: {
    dev: 'dev (UAT / Sandbox)',
    pro: 'pro (Production / Live)',
  },
  SERVER_TYPE: {
    development: 'development (Static OTP 1234)',
    production: 'production (Live Random OTP)',
  },
  OTP_PROVIDER: {
    MSG91: 'MSG91 (Live SMS)',
    MOCK: 'MOCK (Console OTP)',
  },
  MAINTENANCE_TYPE: {
    false: 'false (Maintenance Off)',
    true: 'true (Maintenance On)',
  },
};

const TABS = [
  {
    id: 'cashfree',
    label: 'Payment Gateway (Cashfree)',
    icon: 'bi-credit-card-2-front',
    categories: ['cashfree'],
  },
  {
    id: 'fees',
    label: 'Platform & Visiting Fees',
    icon: 'bi-currency-rupee',
    categories: ['fees'],
  },
  {
    id: 'slots',
    label: 'Booking Hours & Timeframe',
    icon: 'bi-clock-history',
    categories: ['slots'],
  },
  {
    id: 'server_otp',
    label: 'Server & MSG91 OTP',
    icon: 'bi-hdd-network',
    categories: ['server', 'msg91'],
  },
  {
    id: 'integrations',
    label: 'Firebase & Google Maps',
    icon: 'bi-cloud-check',
    categories: ['firebase', 'google'],
  },
  {
    id: 'contacts',
    label: 'Support Contacts',
    icon: 'bi-headset',
    categories: ['contacts'],
  },
  {
    id: 'versions',
    label: 'Maintenance & App Versions',
    icon: 'bi-phone',
    categories: ['maintenance', 'versions'],
  },
  {
    id: 'email_receipt',
    label: 'Email & Bill Receipt (SES / SMTP)',
    icon: 'bi-envelope-check',
    categories: [],
  },
];

const SettingsPage = () => {
  const navigate = useNavigate();
  const { isAdmin, can } = usePermissions();
  const canViewSettings = isAdmin && can('settings.view');
  const canEditSettings = isAdmin && can('settings.edit');
  const [activeTab, setActiveTab] = useState('cashfree');
  const [formData, setFormData] = useState({});
  const [dbEnums, setDbEnums] = useState(DEFAULT_ENUMS);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);
  const [successMsg, setSuccessMsg] = useState(null);
  const [showSecrets, setShowSecrets] = useState({
    DEV_CASHFREE_SECRET_KEY: true,
    PRO_CASHFREE_SECRET_KEY: true,
    MSG91_AUTH_KEY: true,
    GMAP_API_KEY: true,
  });

  // Email & Bill Receipt (AWS SES / SMTP) Config State
  const [emailConfig, setEmailConfig] = useState({
    isEnabled: true,
    provider: 'SMTP',
    fromName: 'OKJI Home Services',
    fromEmail: 'noreply@okjii.com',
    sesRegion: 'ap-south-1',
    sesAccessKeyId: '',
    sesSecretAccessKey: '',
    smtpHost: 'smtp.gmail.com',
    smtpPort: 587,
    smtpSecure: false,
    smtpUser: '',
    smtpPass: '',
    autoSendOnPayment: true,
    autoSendOnComplete: true,
  });
  const [testEmailTo, setTestEmailTo] = useState('');
  const [sendingTestEmail, setSendingTestEmail] = useState(false);

  const currentTabConfig = TABS.find((t) => t.id === activeTab) || TABS[0];

  const loadAllSettings = useCallback(async () => {
    if (!canViewSettings) return;
    setLoading(true);
    setError(null);
    try {
      const [data, mailCfg] = await Promise.all([
        settingsAPI.getAll(),
        receiptAPI.getEmailConfig().catch(() => null),
      ]);
      if (data?.settings) {
        setFormData(data.settings);
      }
      if (data?.enums) {
        setDbEnums((prev) => ({ ...prev, ...data.enums }));
      }
      if (mailCfg) {
        setEmailConfig(mailCfg);
      }
    } catch (err) {
      try {
        const merged = {};
        for (const cat of currentTabConfig.categories) {
          const res = await settingsAPI.getCategory(cat);
          if (res?.settings) {
            Object.assign(merged, res.settings);
          } else if (res && cat === 'fees') {
            merged.PLATFORM_FEE = res.PLATFORM_FEE ?? String(res.platformFee ?? '');
            merged.VISITING_FEE = res.VISITING_FEE ?? String(res.visitingFee ?? '');
          }
        }
        setFormData((prev) => ({ ...prev, ...merged }));
      } catch (fallbackErr) {
        console.error('Failed to load settings:', fallbackErr);
        setError(
          fallbackErr.response?.data?.message ||
            fallbackErr.message ||
            'Failed to load settings from database'
        );
      }
    } finally {
      setLoading(false);
    }
  }, [currentTabConfig, isAdmin]);

  useEffect(() => {
    loadAllSettings();
  }, [loadAllSettings]);

  if (!canViewSettings) {
    return (
      <div className="container-fluid p-4">
        <div
          className="card border-danger-subtle shadow-sm"
          style={{ maxWidth: '540px', margin: '2rem auto' }}
        >
          <div className="card-body text-center p-4">
            <div className="text-danger mb-3">
              <i className="bi bi-shield-lock-fill fs-1"></i>
            </div>
            <h5 className="fw-bold mb-2">Admin Access Only</h5>
            <p className="text-muted small mb-4">
              You do not have permission to view or modify System Settings. Only users with the{' '}
              <code>admin</code> role can access this section.
            </p>
            <button
              type="button"
              className="btn btn-primary btn-sm px-4"
              onClick={() => navigate('/dashboard')}
            >
              <i className="bi bi-arrow-left me-1"></i>
              Back to Dashboard
            </button>
          </div>
        </div>
      </div>
    );
  }

  const handleFieldChange = (key, value) => {
    setFormData((prev) => ({
      ...prev,
      [key]: value,
    }));
    setSuccessMsg(null);
  };

  const handleQuickSwitchCashfreeServer = async (newServerMode) => {
    setSaving(true);
    setError(null);
    setSuccessMsg(null);
    try {
      await settingsAPI.updateKey('server', newServerMode);
      setFormData((prev) => ({ ...prev, server: newServerMode }));
      setSuccessMsg(
        `Cashfree payment gateway switched to ${
          newServerMode === 'pro' ? 'Production (pro)' : 'UAT / Sandbox (dev)'
        } in database.`
      );
    } catch (err) {
      console.error('Failed to switch Cashfree server mode:', err);
      setError(err.response?.data?.message || err.message || 'Failed to switch gateway mode');
    } finally {
      setSaving(false);
    }
  };

  const handleSave = async (e) => {
    if (e) e.preventDefault();
    setSaving(true);
    setError(null);
    setSuccessMsg(null);

    try {
      if (activeTab === 'email_receipt') {
        const updatedMail = await receiptAPI.updateEmailConfig(emailConfig);
        setEmailConfig(updatedMail);
        setSuccessMsg(
          `Email & Bill Receipt settings saved! Mail Service: ${
            updatedMail.isEnabled ? 'ON' : 'OFF'
          } | Active Provider: ${updatedMail.provider}`,
        );
        setSaving(false);
        return;
      }

      const payload = { ...formData };
      delete payload.id;
      delete payload.created_at;
      delete payload.updated_at;

      for (const cat of currentTabConfig.categories) {
        await settingsAPI.updateCategory(cat, payload);
      }
      await loadAllSettings();
      setSuccessMsg(`${currentTabConfig.label} saved to database successfully.`);
    } catch (err) {
      console.error('Failed to save settings:', err);
      setError(err.response?.data?.message || err.message || 'Failed to save settings');
    } finally {
      setSaving(false);
    }
  };

  const toggleSecret = (key) => {
    setShowSecrets((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const renderEnumDropdown = (fieldKey, title, helperText) => {
    const options = dbEnums[fieldKey] || DEFAULT_ENUMS[fieldKey] || [];
    const currentValue =
      formData[fieldKey] !== undefined && formData[fieldKey] !== null
        ? String(formData[fieldKey])
        : options[0] || '';
    const labelMap = ENUM_OPTION_LABELS[fieldKey] || {};

    return (
      <div className="min-w-0">
        <label className="form-label fw-semibold mb-1 d-flex flex-wrap align-items-center gap-1">
          <span>{title}</span>
          <code className="small text-muted fw-normal">({fieldKey})</code>
        </label>
        <select
          className="form-select"
          value={currentValue}
          onChange={(e) => handleFieldChange(fieldKey, e.target.value)}
        >
          {options.map((opt) => (
            <option key={opt} value={opt}>
              {labelMap[opt] || opt}
            </option>
          ))}
        </select>
        {helperText && <div className="form-text small">{helperText}</div>}
      </div>
    );
  };

  const isCashfreeProd = ['pro', 'prod', 'production', 'live'].includes(
    String(formData.server || '').toLowerCase()
  );

  const renderCashfreeSettings = () => (
    <div>
      {/* Enum Dropdown + Quick Environment Switcher Card */}
      <div className="p-3 rounded-3 border bg-light mb-4">
        <div className="row g-3 align-items-center">
          <div className="col-12 col-lg-6">
            {renderEnumDropdown(
              'server',
              'Active Cashfree Environment',
              'Controls which Cashfree credentials and URL are used for customer & partner payments.'
            )}
          </div>

          <div className="col-12 col-lg-6 d-flex flex-column align-items-lg-end justify-content-center">
            <div className="d-flex align-items-center gap-2 mb-2">
              <span className="text-muted small">Current DB Mode:</span>
              <span
                className={`badge ${
                  isCashfreeProd ? 'bg-danger' : 'bg-warning text-dark'
                } px-2 py-1`}
              >
                {isCashfreeProd ? 'PRODUCTION (pro)' : 'UAT / SANDBOX (dev)'}
              </span>
            </div>
            {canEditSettings && (
              <div className="btn-group btn-group-sm" role="group" aria-label="Cashfree Mode Switch">
                <button
                  type="button"
                  className={`btn ${
                    !isCashfreeProd ? 'btn-warning fw-semibold' : 'btn-outline-secondary'
                  }`}
                  disabled={saving}
                  onClick={() => handleQuickSwitchCashfreeServer('dev')}
                >
                  <i className="bi bi-bug me-1"></i>Switch to dev (UAT)
                </button>
                <button
                  type="button"
                  className={`btn ${
                    isCashfreeProd ? 'btn-danger fw-semibold' : 'btn-outline-secondary'
                  }`}
                  disabled={saving}
                  onClick={() => handleQuickSwitchCashfreeServer('pro')}
                >
                  <i className="bi bi-shield-check me-1"></i>Switch to pro (Live)
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="row g-4">
        {/* Sandbox / DEV Credentials */}
        <div className="col-12 col-xl-6">
          <div className={`card border h-100 ${!isCashfreeProd ? 'border-warning shadow-sm' : ''}`}>
            <div className="card-header bg-warning-subtle d-flex justify-content-between align-items-center">
              <span className="fw-semibold text-dark">
                <i className="bi bi-bug me-2"></i>Sandbox / UAT Credentials (DEV)
              </span>
              {!isCashfreeProd && <span className="badge bg-warning text-dark">Active</span>}
            </div>
            <div className="card-body">
              <div className="mb-3">
                <label className="form-label fw-semibold">DEV_CASHFREE_URL</label>
                <input
                  type="text"
                  className="form-control"
                  value={formData.DEV_CASHFREE_URL ?? ''}
                  onChange={(e) => handleFieldChange('DEV_CASHFREE_URL', e.target.value)}
                  placeholder="https://sandbox.cashfree.com/pg"
                />
              </div>
              <div className="mb-3">
                <label className="form-label fw-semibold">DEV_CASHFREE_APP_ID</label>
                <input
                  type="text"
                  className="form-control font-monospace"
                  value={formData.DEV_CASHFREE_APP_ID ?? ''}
                  onChange={(e) => handleFieldChange('DEV_CASHFREE_APP_ID', e.target.value)}
                  placeholder="TEST..."
                />
              </div>
              <div className="mb-0">
                <label className="form-label fw-semibold">DEV_CASHFREE_SECRET_KEY</label>
                <div className="input-group">
                  <input
                    type={showSecrets.DEV_CASHFREE_SECRET_KEY ? 'text' : 'password'}
                    className="form-control font-monospace"
                    value={formData.DEV_CASHFREE_SECRET_KEY ?? ''}
                    onChange={(e) => handleFieldChange('DEV_CASHFREE_SECRET_KEY', e.target.value)}
                    placeholder="cfsk_ma_test_..."
                  />
                  <button
                    type="button"
                    className="btn btn-outline-secondary"
                    onClick={() => toggleSecret('DEV_CASHFREE_SECRET_KEY')}
                    title={showSecrets.DEV_CASHFREE_SECRET_KEY ? 'Mask key' : 'Show key'}
                  >
                    <i
                      className={`bi ${
                        showSecrets.DEV_CASHFREE_SECRET_KEY ? 'bi-eye-slash' : 'bi-eye'
                      }`}
                    ></i>
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Production / PRO Credentials */}
        <div className="col-12 col-xl-6">
          <div className={`card border h-100 ${isCashfreeProd ? 'border-danger shadow-sm' : ''}`}>
            <div className="card-header bg-danger-subtle d-flex justify-content-between align-items-center">
              <span className="fw-semibold text-danger-emphasis">
                <i className="bi bi-shield-check me-2"></i>Production / Live Credentials (PRO)
              </span>
              {isCashfreeProd && <span className="badge bg-danger">Active</span>}
            </div>
            <div className="card-body">
              <div className="mb-3">
                <label className="form-label fw-semibold">PRO_CASHFREE_URL</label>
                <input
                  type="text"
                  className="form-control"
                  value={formData.PRO_CASHFREE_URL ?? ''}
                  onChange={(e) => handleFieldChange('PRO_CASHFREE_URL', e.target.value)}
                  placeholder="https://api.cashfree.com/pg"
                />
              </div>
              <div className="mb-3">
                <label className="form-label fw-semibold">PRO_CASHFREE_APP_ID</label>
                <input
                  type="text"
                  className="form-control font-monospace"
                  value={formData.PRO_CASHFREE_APP_ID ?? ''}
                  onChange={(e) => handleFieldChange('PRO_CASHFREE_APP_ID', e.target.value)}
                  placeholder="Live App ID"
                />
              </div>
              <div className="mb-0">
                <label className="form-label fw-semibold">PRO_CASHFREE_SECRET_KEY</label>
                <div className="input-group">
                  <input
                    type={showSecrets.PRO_CASHFREE_SECRET_KEY ? 'text' : 'password'}
                    className="form-control font-monospace"
                    value={formData.PRO_CASHFREE_SECRET_KEY ?? ''}
                    onChange={(e) => handleFieldChange('PRO_CASHFREE_SECRET_KEY', e.target.value)}
                    placeholder="cfsk_ma_prod_..."
                  />
                  <button
                    type="button"
                    className="btn btn-outline-secondary"
                    onClick={() => toggleSecret('PRO_CASHFREE_SECRET_KEY')}
                    title={showSecrets.PRO_CASHFREE_SECRET_KEY ? 'Mask key' : 'Show key'}
                  >
                    <i
                      className={`bi ${
                        showSecrets.PRO_CASHFREE_SECRET_KEY ? 'bi-eye-slash' : 'bi-eye'
                      }`}
                    ></i>
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );

  const renderFeesSettings = () => (
    <div className="row g-3">
      <div className="col-12 col-md-6">
        <label className="form-label fw-semibold">
          Platform Fee (₹) <code className="small text-muted fw-normal">(PLATFORM_FEE)</code>
        </label>
        <input
          type="number"
          step="0.01"
          className="form-control"
          value={formData.PLATFORM_FEE ?? ''}
          onChange={(e) => handleFieldChange('PLATFORM_FEE', e.target.value)}
          placeholder="9.9"
        />
        <div className="form-text">Added automatically to customer booking totals.</div>
      </div>
      <div className="col-12 col-md-6">
        <label className="form-label fw-semibold">
          Visiting Fee (₹) <code className="small text-muted fw-normal">(VISITING_FEE)</code>
        </label>
        <input
          type="number"
          step="0.01"
          className="form-control"
          value={formData.VISITING_FEE ?? ''}
          onChange={(e) => handleFieldChange('VISITING_FEE', e.target.value)}
          placeholder="99"
        />
        <div className="form-text">Standard partner visiting fee applied to bookings.</div>
      </div>
    </div>
  );

  const renderSlotsSettings = () => {
    const startH = Number.isFinite(Number(formData.BOOKING_START_HOUR))
      ? Math.min(23, Math.max(0, Math.floor(Number(formData.BOOKING_START_HOUR))))
      : 9;
    const endH = Number.isFinite(Number(formData.BOOKING_END_HOUR))
      ? Math.min(23, Math.max(startH, Math.floor(Number(formData.BOOKING_END_HOUR))))
      : 18;
    const intervalH = Number.isFinite(Number(formData.BOOKING_SLOT_INTERVAL))
      ? Math.min(24, Math.max(1, Math.floor(Number(formData.BOOKING_SLOT_INTERVAL))))
      : 2;
    const maxDays = Number.isFinite(Number(formData.BOOKING_MAX_DAYS))
      ? Math.min(30, Math.max(1, Math.floor(Number(formData.BOOKING_MAX_DAYS))))
      : 3;

    const previewSlots = [];
    for (let h = startH; h <= endH; h += intervalH) {
      const period = h >= 12 ? 'PM' : 'AM';
      const hour12 = h % 12 === 0 ? 12 : h % 12;
      previewSlots.push(`${hour12}:00 ${period}`);
    }

    return (
      <div className="row g-3">
        <div className="col-12 col-md-6">
          <label className="form-label fw-semibold">
            Booking Start Hour (24h){' '}
            <code className="small text-muted fw-normal">(BOOKING_START_HOUR)</code>
          </label>
          <input
            type="number"
            min="0"
            max="23"
            step="1"
            className="form-control"
            value={formData.BOOKING_START_HOUR ?? 9}
            onChange={(e) => handleFieldChange('BOOKING_START_HOUR', e.target.value)}
            placeholder="9"
          />
          <div className="form-text">
            First booking slot hour of the day in 24-hour format (e.g., <code>9</code> = 9:00 AM).
          </div>
        </div>

        <div className="col-12 col-md-6">
          <label className="form-label fw-semibold">
            Booking End / Cutoff Hour (24h){' '}
            <code className="small text-muted fw-normal">(BOOKING_END_HOUR)</code>
          </label>
          <input
            type="number"
            min="0"
            max="23"
            step="1"
            className="form-control"
            value={formData.BOOKING_END_HOUR ?? 18}
            onChange={(e) => handleFieldChange('BOOKING_END_HOUR', e.target.value)}
            placeholder="18"
          />
          <div className="form-text">
            Latest hour for slots & daily cutoff in 24-hour format (e.g., <code>18</code> = 6:00 PM).
          </div>
        </div>

        <div className="col-12 col-md-6">
          <label className="form-label fw-semibold">
            Slot Interval / Gap (Hours){' '}
            <code className="small text-muted fw-normal">(BOOKING_SLOT_INTERVAL)</code>
          </label>
          <input
            type="number"
            min="1"
            max="12"
            step="1"
            className="form-control"
            value={formData.BOOKING_SLOT_INTERVAL ?? 2}
            onChange={(e) => handleFieldChange('BOOKING_SLOT_INTERVAL', e.target.value)}
            placeholder="2"
          />
          <div className="form-text">
            Hour gap between consecutive time slots (e.g., <code>2</code> = every 2 hours,{' '}
            <code>1</code> = every 1 hour).
          </div>
        </div>

        <div className="col-12 col-md-6">
          <label className="form-label fw-semibold">
            Booking Date Timeframe (Days){' '}
            <code className="small text-muted fw-normal">(BOOKING_MAX_DAYS)</code>
          </label>
          <input
            type="number"
            min="1"
            max="30"
            step="1"
            className="form-control"
            value={formData.BOOKING_MAX_DAYS ?? 3}
            onChange={(e) => handleFieldChange('BOOKING_MAX_DAYS', e.target.value)}
            placeholder="3"
          />
          <div className="form-text">
            Number of upcoming selectable days returned by <code>/bookings/dates</code> (e.g.,{' '}
            <code>3</code> days).
          </div>
        </div>

        <div className="col-12 mt-3">
          <div className="p-3 rounded-3 border bg-light">
            <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-2">
              <span className="fw-semibold small text-secondary">
                <i className="bi bi-calendar2-check me-1 text-primary"></i>
                Live Slot Preview ({previewSlots.length} slots/day • {maxDays}-day booking window)
              </span>
            </div>
            <div className="d-flex flex-wrap gap-2">
              {previewSlots.map((slot) => (
                <span
                  key={slot}
                  className="badge bg-white text-dark border px-3 py-2 fw-medium shadow-xs"
                >
                  <i className="bi bi-clock me-1 text-primary"></i>
                  {slot}
                </span>
              ))}
            </div>
          </div>
        </div>
      </div>
    );
  };

  const renderServerOtpSettings = () => (
    <div className="row g-3">
      <div className="col-12 col-md-6 col-xl-4">
        {renderEnumDropdown(
          'server',
          'Server Mode',
          'Payment gateway mode: dev (Sandbox) or pro (Production).'
        )}
      </div>
      <div className="col-12 col-md-6 col-xl-4">
        {renderEnumDropdown(
          'SERVER_TYPE',
          'Server Environment',
          'development uses OTP 1234; production sends random 4-digit OTP.'
        )}
      </div>
      <div className="col-12 col-md-12 col-xl-4">
        {renderEnumDropdown(
          'OTP_PROVIDER',
          'OTP Provider',
          'Select MSG91 live SMS provider or MOCK provider.'
        )}
      </div>

      <div className="col-12">
        <hr className="my-2" />
        <h6 className="fw-bold mb-0">MSG91 SMS Configuration</h6>
      </div>

      <div className="col-12 col-md-6">
        <label className="form-label fw-semibold">MSG91_URL</label>
        <input
          type="text"
          className="form-control"
          value={formData.MSG91_URL ?? ''}
          onChange={(e) => handleFieldChange('MSG91_URL', e.target.value)}
        />
      </div>
      <div className="col-12 col-md-6">
        <label className="form-label fw-semibold">MSG91_AUTH_KEY</label>
        <div className="input-group">
          <input
            type={showSecrets.MSG91_AUTH_KEY ? 'text' : 'password'}
            className="form-control font-monospace"
            value={formData.MSG91_AUTH_KEY ?? ''}
            onChange={(e) => handleFieldChange('MSG91_AUTH_KEY', e.target.value)}
          />
          <button
            type="button"
            className="btn btn-outline-secondary"
            onClick={() => toggleSecret('MSG91_AUTH_KEY')}
          >
            <i className={`bi ${showSecrets.MSG91_AUTH_KEY ? 'bi-eye-slash' : 'bi-eye'}`}></i>
          </button>
        </div>
      </div>
      <div className="col-12 col-md-6">
        <label className="form-label fw-semibold">MSG91_LOGIN_OTP_TEMPLATE_ID</label>
        <input
          type="text"
          className="form-control font-monospace"
          value={formData.MSG91_LOGIN_OTP_TEMPLATE_ID ?? ''}
          onChange={(e) => handleFieldChange('MSG91_LOGIN_OTP_TEMPLATE_ID', e.target.value)}
        />
      </div>
      <div className="col-12 col-md-6">
        <label className="form-label fw-semibold">MSG91_WORK_OTP_TEMPLATE_ID</label>
        <input
          type="text"
          className="form-control font-monospace"
          value={formData.MSG91_WORK_OTP_TEMPLATE_ID ?? ''}
          onChange={(e) => handleFieldChange('MSG91_WORK_OTP_TEMPLATE_ID', e.target.value)}
        />
      </div>
    </div>
  );

  const renderIntegrationsSettings = () => (
    <div className="row g-3">
      <div className="col-12">
        <label className="form-label fw-semibold">
          Google Maps API Key <code className="small text-muted fw-normal">(GMAP_API_KEY)</code>
        </label>
        <div className="input-group">
          <input
            type={showSecrets.GMAP_API_KEY ? 'text' : 'password'}
            className="form-control font-monospace"
            value={formData.GMAP_API_KEY ?? ''}
            onChange={(e) => handleFieldChange('GMAP_API_KEY', e.target.value)}
          />
          <button
            type="button"
            className="btn btn-outline-secondary"
            onClick={() => toggleSecret('GMAP_API_KEY')}
          >
            <i className={`bi ${showSecrets.GMAP_API_KEY ? 'bi-eye-slash' : 'bi-eye'}`}></i>
          </button>
        </div>
      </div>
      <div className="col-12">
        <label className="form-label fw-semibold">
          Firebase / FCM Key <code className="small text-muted fw-normal">(FCM)</code>
        </label>
        <textarea
          rows="4"
          className="form-control font-monospace"
          value={formData.FCM ?? ''}
          onChange={(e) => handleFieldChange('FCM', e.target.value)}
          placeholder="Optional FCM / Firebase configuration stored in DB"
        />
      </div>
    </div>
  );

  const renderContactsSettings = () => (
    <div className="row g-3">
      <div className="col-12">
        <h6 className="fw-bold mb-1">Customer App (Home Services) Contacts</h6>
      </div>
      <div className="col-12 col-md-4">
        <label className="form-label fw-semibold">HOME_SERVICES_EMAIL</label>
        <input
          type="email"
          className="form-control"
          value={formData.HOME_SERVICES_EMAIL ?? ''}
          onChange={(e) => handleFieldChange('HOME_SERVICES_EMAIL', e.target.value)}
        />
      </div>
      <div className="col-12 col-md-4">
        <label className="form-label fw-semibold">HOME_SERVICES_PHONE</label>
        <input
          type="text"
          className="form-control"
          value={formData.HOME_SERVICES_PHONE ?? ''}
          onChange={(e) => handleFieldChange('HOME_SERVICES_PHONE', e.target.value)}
        />
      </div>
      <div className="col-12 col-md-4">
        <label className="form-label fw-semibold">HOME_SERVICES_WHATSAPP</label>
        <input
          type="text"
          className="form-control"
          value={formData.HOME_SERVICES_WHATSAPP ?? ''}
          onChange={(e) => handleFieldChange('HOME_SERVICES_WHATSAPP', e.target.value)}
        />
      </div>

      <div className="col-12 mt-3">
        <h6 className="fw-bold mb-1">Partner App Contacts</h6>
      </div>
      <div className="col-12 col-md-4">
        <label className="form-label fw-semibold">PARTNER_EMAIL</label>
        <input
          type="email"
          className="form-control"
          value={formData.PARTNER_EMAIL ?? ''}
          onChange={(e) => handleFieldChange('PARTNER_EMAIL', e.target.value)}
        />
      </div>
      <div className="col-12 col-md-4">
        <label className="form-label fw-semibold">PARTNER_PHONE</label>
        <input
          type="text"
          className="form-control"
          value={formData.PARTNER_PHONE ?? ''}
          onChange={(e) => handleFieldChange('PARTNER_PHONE', e.target.value)}
        />
      </div>
      <div className="col-12 col-md-4">
        <label className="form-label fw-semibold">PARTNER_WHATSAPP</label>
        <input
          type="text"
          className="form-control"
          value={formData.PARTNER_WHATSAPP ?? ''}
          onChange={(e) => handleFieldChange('PARTNER_WHATSAPP', e.target.value)}
        />
      </div>
    </div>
  );

  const renderVersionsSettings = () => (
    <div className="row g-3">
      <div className="col-12 col-md-6">
        {renderEnumDropdown(
          'MAINTENANCE_TYPE',
          'Maintenance Mode',
          'Set to true to put customer and partner apps into maintenance mode.'
        )}
      </div>

      <div className="col-12 mt-3">
        <h6 className="fw-bold mb-1">Customer App Versions</h6>
      </div>
      <div className="col-12 col-md-6">
        <label className="form-label fw-semibold">HOME_SERVICES_ANDROID_VERSION</label>
        <input
          type="text"
          className="form-control"
          value={formData.HOME_SERVICES_ANDROID_VERSION ?? ''}
          onChange={(e) => handleFieldChange('HOME_SERVICES_ANDROID_VERSION', e.target.value)}
        />
      </div>
      <div className="col-12 col-md-6">
        <label className="form-label fw-semibold">HOME_SERVICES_IOS_VERSION</label>
        <input
          type="text"
          className="form-control"
          value={formData.HOME_SERVICES_IOS_VERSION ?? ''}
          onChange={(e) => handleFieldChange('HOME_SERVICES_IOS_VERSION', e.target.value)}
        />
      </div>
      <div className="col-12">
        <label className="form-label fw-semibold">HOME_SERVICES_VERSION_FEATURES</label>
        <textarea
          rows="2"
          className="form-control"
          value={formData.HOME_SERVICES_VERSION_FEATURES ?? ''}
          onChange={(e) => handleFieldChange('HOME_SERVICES_VERSION_FEATURES', e.target.value)}
        />
      </div>

      <div className="col-12 mt-3">
        <h6 className="fw-bold mb-1">Partner App Versions</h6>
      </div>
      <div className="col-12 col-md-6">
        <label className="form-label fw-semibold">PARTNER_ANDROID_VERSION</label>
        <input
          type="text"
          className="form-control"
          value={formData.PARTNER_ANDROID_VERSION ?? ''}
          onChange={(e) => handleFieldChange('PARTNER_ANDROID_VERSION', e.target.value)}
        />
      </div>
      <div className="col-12 col-md-6">
        <label className="form-label fw-semibold">PARTNER_IOS_VERSION</label>
        <input
          type="text"
          className="form-control"
          value={formData.PARTNER_IOS_VERSION ?? ''}
          onChange={(e) => handleFieldChange('PARTNER_IOS_VERSION', e.target.value)}
        />
      </div>
      <div className="col-12">
        <label className="form-label fw-semibold">PARTNER_VERSION_FEATURES</label>
        <textarea
          rows="2"
          className="form-control"
          value={formData.PARTNER_VERSION_FEATURES ?? ''}
          onChange={(e) => handleFieldChange('PARTNER_VERSION_FEATURES', e.target.value)}
        />
      </div>
    </div>
  );

  const handleSendTestEmail = async () => {
    if (!testEmailTo.trim()) return;
    setSendingTestEmail(true);
    setError(null);
    setSuccessMsg(null);
    try {
      await receiptAPI.updateEmailConfig(emailConfig);
      const res = await receiptAPI.sendTestEmail(testEmailTo.trim());
      setSuccessMsg(res?.message || `Test email sent to ${testEmailTo.trim()}!`);
    } catch (err) {
      setError(err.response?.data?.message || err.message || 'Test email failed');
    } finally {
      setSendingTestEmail(false);
    }
  };

  const renderEmailReceiptSettings = () => (
    <div className="row g-3">
      {/* Master Mail Service ON/OFF & Provider Selector Card */}
      <div className="col-12">
        <div className="card border bg-light-subtle">
          <div className="card-body d-flex flex-wrap justify-content-between align-items-center gap-3">
            <div>
              <h6 className="fw-bold mb-1 d-flex align-items-center gap-2">
                <i className="bi bi-envelope-check-fill text-primary"></i>
                Mail Service Master Switch & Provider Flag
                <span className={`badge ${emailConfig.isEnabled ? 'bg-success' : 'bg-secondary'}`}>
                  {emailConfig.isEnabled ? 'MAIL SERVICE: ON' : 'MAIL SERVICE: OFF'}
                </span>
                <span className="badge bg-primary">PROVIDER: {emailConfig.provider}</span>
              </h6>
              <small className="text-muted">
                Toggle whether customer Bill Receipt emails are enabled, and choose between AWS SES
                or SMTP.
              </small>
            </div>

            <div className="d-flex flex-wrap align-items-center gap-2">
              <div className="btn-group btn-group-sm" role="group">
                <button
                  type="button"
                  className={`btn fw-semibold ${
                    emailConfig.isEnabled ? 'btn-success' : 'btn-outline-secondary'
                  }`}
                  onClick={() => setEmailConfig((p) => ({ ...p, isEnabled: true }))}
                >
                  Mail ON
                </button>
                <button
                  type="button"
                  className={`btn fw-semibold ${
                    !emailConfig.isEnabled ? 'btn-danger' : 'btn-outline-secondary'
                  }`}
                  onClick={() => setEmailConfig((p) => ({ ...p, isEnabled: false }))}
                >
                  Mail OFF
                </button>
              </div>

              <div className="btn-group btn-group-sm ms-2" role="group">
                <button
                  type="button"
                  className={`btn fw-semibold ${
                    emailConfig.provider === 'SES' ? 'btn-primary' : 'btn-outline-secondary'
                  }`}
                  onClick={() => setEmailConfig((p) => ({ ...p, provider: 'SES' }))}
                >
                  Use AWS SES
                </button>
                <button
                  type="button"
                  className={`btn fw-semibold ${
                    emailConfig.provider === 'SMTP' ? 'btn-primary' : 'btn-outline-secondary'
                  }`}
                  onClick={() => setEmailConfig((p) => ({ ...p, provider: 'SMTP' }))}
                >
                  Use SMTP
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Sender Identity & Auto-Send Flags */}
      <div className="col-md-6">
        <label className="form-label fw-semibold">Sender Display Name</label>
        <input
          type="text"
          className="form-control"
          value={emailConfig.fromName || ''}
          onChange={(e) => setEmailConfig((p) => ({ ...p, fromName: e.target.value }))}
          placeholder="OKJI Home Services"
        />
      </div>
      <div className="col-md-6">
        <label className="form-label fw-semibold">Sender Email Address (Verified in SES/SMTP)</label>
        <input
          type="email"
          className="form-control"
          value={emailConfig.fromEmail || ''}
          onChange={(e) => setEmailConfig((p) => ({ ...p, fromEmail: e.target.value }))}
          placeholder="noreply@okjii.com"
        />
      </div>

      <div className="col-md-6">
        <div className="form-check form-switch mt-1">
          <input
            className="form-check-input"
            type="checkbox"
            id="autoSendPaymentSwitch"
            checked={Boolean(emailConfig.autoSendOnPayment)}
            onChange={(e) =>
              setEmailConfig((p) => ({ ...p, autoSendOnPayment: e.target.checked }))
            }
          />
          <label className="form-check-label fw-semibold" htmlFor="autoSendPaymentSwitch">
            Auto-email Bill Receipt when Customer Payment is Received
          </label>
        </div>
      </div>
      <div className="col-md-6">
        <div className="form-check form-switch mt-1">
          <input
            className="form-check-input"
            type="checkbox"
            id="autoSendCompleteSwitch"
            checked={Boolean(emailConfig.autoSendOnComplete)}
            onChange={(e) =>
              setEmailConfig((p) => ({ ...p, autoSendOnComplete: e.target.checked }))
            }
          />
          <label className="form-check-label fw-semibold" htmlFor="autoSendCompleteSwitch">
            Auto-email Final Bill Receipt when Booking is Completed
          </label>
        </div>
      </div>

      <hr className="my-3" />

      {/* AWS SES Configuration */}
      <div className="col-12">
        <h6 className="fw-bold text-primary mb-1">
          1. AWS SES Configuration {emailConfig.provider === 'SES' && '(Currently Active)'}
        </h6>
      </div>
      <div className="col-md-4">
        <label className="form-label fw-semibold">AWS SES Region</label>
        <input
          type="text"
          className="form-control"
          value={emailConfig.sesRegion || ''}
          onChange={(e) => setEmailConfig((p) => ({ ...p, sesRegion: e.target.value }))}
          placeholder="ap-south-1"
        />
      </div>
      <div className="col-md-4">
        <label className="form-label fw-semibold">AWS SES Access Key ID</label>
        <input
          type="text"
          className="form-control"
          value={emailConfig.sesAccessKeyId || ''}
          onChange={(e) => setEmailConfig((p) => ({ ...p, sesAccessKeyId: e.target.value }))}
          placeholder="AKIA..."
        />
      </div>
      <div className="col-md-4">
        <label className="form-label fw-semibold">AWS SES Secret Access Key</label>
        <input
          type="password"
          className="form-control"
          value={emailConfig.sesSecretAccessKey || ''}
          onChange={(e) => setEmailConfig((p) => ({ ...p, sesSecretAccessKey: e.target.value }))}
          placeholder="Secret key..."
        />
      </div>

      <hr className="my-3" />

      {/* SMTP Configuration */}
      <div className="col-12">
        <h6 className="fw-bold text-success mb-1">
          2. SMTP Server Configuration {emailConfig.provider === 'SMTP' && '(Currently Active)'}
        </h6>
      </div>
      <div className="col-md-5">
        <label className="form-label fw-semibold">SMTP Host</label>
        <input
          type="text"
          className="form-control"
          value={emailConfig.smtpHost || ''}
          onChange={(e) => setEmailConfig((p) => ({ ...p, smtpHost: e.target.value }))}
          placeholder="smtp.gmail.com"
        />
      </div>
      <div className="col-md-3">
        <label className="form-label fw-semibold">SMTP Port</label>
        <input
          type="number"
          className="form-control"
          value={emailConfig.smtpPort ?? 587}
          onChange={(e) => setEmailConfig((p) => ({ ...p, smtpPort: Number(e.target.value) }))}
          placeholder="587"
        />
      </div>
      <div className="col-md-4 d-flex align-items-end">
        <div className="form-check form-switch mb-2">
          <input
            className="form-check-input"
            type="checkbox"
            id="smtpSecureSwitch"
            checked={Boolean(emailConfig.smtpSecure)}
            onChange={(e) => setEmailConfig((p) => ({ ...p, smtpSecure: e.target.checked }))}
          />
          <label className="form-check-label fw-semibold" htmlFor="smtpSecureSwitch">
            Use SSL/TLS (Port 465)
          </label>
        </div>
      </div>
      <div className="col-md-6">
        <label className="form-label fw-semibold">SMTP Username / Email</label>
        <input
          type="text"
          className="form-control"
          value={emailConfig.smtpUser || ''}
          onChange={(e) => setEmailConfig((p) => ({ ...p, smtpUser: e.target.value }))}
          placeholder="your-email@gmail.com"
        />
      </div>
      <div className="col-md-6">
        <label className="form-label fw-semibold">SMTP Password / App Password</label>
        <input
          type="password"
          className="form-control"
          value={emailConfig.smtpPass || ''}
          onChange={(e) => setEmailConfig((p) => ({ ...p, smtpPass: e.target.value }))}
          placeholder="SMTP or App Password"
        />
      </div>

      {/* Send Test Email Box */}
      <div className="col-12 mt-3">
        <div className="card border-primary-subtle bg-light">
          <div className="card-body py-2 px-3 d-flex flex-wrap justify-content-between align-items-center gap-2">
            <span className="small fw-semibold">
              <i className="bi bi-send-check me-1 text-primary"></i>
              Test Active Provider ({emailConfig.provider}):
            </span>
            <div className="input-group input-group-sm" style={{ maxWidth: 420 }}>
              <input
                type="email"
                className="form-control"
                placeholder="Enter recipient email to test..."
                value={testEmailTo}
                onChange={(e) => setTestEmailTo(e.target.value)}
              />
              <button
                type="button"
                className="btn btn-primary fw-semibold"
                disabled={sendingTestEmail || !testEmailTo.trim()}
                onClick={handleSendTestEmail}
              >
                {sendingTestEmail ? 'Sending...' : `Send Test via ${emailConfig.provider}`}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );

  const renderActiveTabContent = () => {
    switch (activeTab) {
      case 'cashfree':
        return renderCashfreeSettings();
      case 'fees':
        return renderFeesSettings();
      case 'slots':
        return renderSlotsSettings();
      case 'server_otp':
        return renderServerOtpSettings();
      case 'integrations':
        return renderIntegrationsSettings();
      case 'contacts':
        return renderContactsSettings();
      case 'versions':
        return renderVersionsSettings();
      case 'email_receipt':
        return renderEmailReceiptSettings();
      default:
        return renderCashfreeSettings();
    }
  };

  return (
    <div className="container-fluid p-3 p-lg-4 w-100 min-w-0">
      <div className="d-flex flex-wrap justify-content-between align-items-center mb-4 gap-2">
        <div>
          <h4 className="mb-0 fw-bold">System Settings</h4>
          <small className="text-muted">
            Manage live database configuration directly from the admin panel
          </small>
        </div>
        <button
          type="button"
          className="btn btn-sm btn-outline-secondary"
          onClick={loadAllSettings}
          disabled={loading || saving}
        >
          <i className="bi bi-arrow-clockwise me-1"></i>
          Refresh from DB
        </button>
      </div>

      <div className="row g-4">
        <div className="col-12 col-lg-3">
          <div className="card shadow-sm border-0">
            <div className="list-group list-group-flush rounded-3">
              {TABS.map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  className={`list-group-item list-group-item-action d-flex align-items-center py-3 ${
                    activeTab === tab.id ? 'active fw-semibold' : ''
                  }`}
                  onClick={() => {
                    setActiveTab(tab.id);
                    setSuccessMsg(null);
                    setError(null);
                  }}
                >
                  <i className={`bi ${tab.icon} me-2`}></i>
                  <span>{tab.label}</span>
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="col-12 col-lg-9 min-w-0">
          <div className="card shadow-sm border-0">
            <div className="card-header bg-white py-3 d-flex flex-wrap justify-content-between align-items-center gap-2">
              <h5 className="mb-0 d-flex align-items-center">
                <i className={`bi ${currentTabConfig.icon} me-2 text-primary`}></i>
                {currentTabConfig.label}
              </h5>
              {formData.updated_at && (
                <small className="text-muted">
                  <i className="bi bi-database-check me-1 text-success"></i>
                  Last DB Update: {new Date(formData.updated_at).toLocaleString()}
                </small>
              )}
            </div>

            <div className="card-body">
              {error && (
                <div className="alert alert-danger d-flex align-items-center mb-3">
                  <i className="bi bi-exclamation-triangle-fill me-2"></i>
                  <div>{error}</div>
                </div>
              )}

              {successMsg && (
                <div className="alert alert-success d-flex align-items-center mb-3">
                  <i className="bi bi-check-circle-fill me-2"></i>
                  <div>{successMsg}</div>
                </div>
              )}

              {loading ? (
                <div className="text-center py-5">
                  <div className="spinner-border text-primary me-2" role="status"></div>
                  <span className="text-muted">Loading settings from database...</span>
                </div>
              ) : (
                <form onSubmit={handleSave}>
                  {renderActiveTabContent()}

                  {canEditSettings && (
                    <div className="d-flex justify-content-end gap-2 mt-4 pt-3 border-top">
                      <button
                        type="button"
                        className="btn btn-outline-secondary"
                        onClick={loadAllSettings}
                        disabled={saving}
                      >
                        Reset to DB Values
                      </button>
                      <button type="submit" className="btn btn-primary px-4" disabled={saving}>
                        {saving ? (
                          <>
                            <span className="spinner-border spinner-border-sm me-2"></span>
                            Saving...
                          </>
                        ) : (
                          <>
                            <i className="bi bi-check2-circle me-1"></i>
                            Save Changes
                          </>
                        )}
                      </button>
                    </div>
                  )}
                </form>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default SettingsPage;
