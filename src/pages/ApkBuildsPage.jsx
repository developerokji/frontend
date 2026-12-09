import React, { useState, useEffect, useRef } from 'react';
import { apkBuildsAPI } from '../services/api';
import { usePermissions } from '../utils/auth';

const formatFileSize = (bytes) => {
  const num = Number(bytes || 0);
  if (!num) return '—';
  const mb = num / (1024 * 1024);
  if (mb >= 1) return `${mb.toFixed(2)} MB`;
  const kb = num / 1024;
  return `${kb.toFixed(1)} KB`;
};

const formatExactTimestamp = (dateStr) => {
  if (!dateStr) return '—';
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return String(dateStr);
  return d.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: true,
  });
};

const formatRelativeTime = (dateStr) => {
  if (!dateStr) return '';
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return '';
  const diffSec = Math.floor((Date.now() - d.getTime()) / 1000);
  if (diffSec < 60) return 'Just now';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDays = Math.floor(diffHr / 24);
  return `${diffDays}d ago`;
};

const ApkBuildsPage = () => {
  const { can } = usePermissions();
  const canUpload = can('apk.upload');
  const canDelete = can('apk.delete');

  const [latest, setLatest] = useState({ partner: null, client: null });
  const [builds, setBuilds] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filterType, setFilterType] = useState('all');

  // Upload form state
  const [showUploadModal, setShowUploadModal] = useState(false);
  const [appType, setAppType] = useState('partner');
  const [versionName, setVersionName] = useState('');
  const [releaseNotes, setReleaseNotes] = useState('');
  const [selectedFile, setSelectedFile] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const fileInputRef = useRef(null);

  const [alertMessage, setAlertMessage] = useState(null);
  const [copiedId, setCopiedId] = useState(null);

  const fetchBuilds = async () => {
    setLoading(true);
    try {
      const res = await apkBuildsAPI.getAll();
      setLatest(res?.latest || { partner: null, client: null });
      setBuilds(Array.isArray(res?.builds) ? res.builds : []);
    } catch (error) {
      setAlertMessage({
        type: 'danger',
        text: error?.message || 'Failed to load APK builds',
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchBuilds();
  }, []);

  const openUploadFor = (type) => {
    setAppType(type);
    setVersionName('');
    setReleaseNotes('');
    setSelectedFile(null);
    setUploadProgress(0);
    if (fileInputRef.current) fileInputRef.current.value = '';
    setShowUploadModal(true);
  };

  const handleUploadSubmit = async (e) => {
    e.preventDefault();
    if (!selectedFile) {
      setAlertMessage({ type: 'warning', text: 'Please select an .apk file to upload.' });
      return;
    }

    setUploading(true);
    setUploadProgress(0);
    setAlertMessage(null);

    try {
      const formData = new FormData();
      formData.append('apk', selectedFile);
      formData.append('appType', appType);
      if (versionName.trim()) formData.append('versionName', versionName.trim());
      if (releaseNotes.trim()) formData.append('releaseNotes', releaseNotes.trim());

      await apkBuildsAPI.upload(formData, (progressEvent) => {
        if (progressEvent.total) {
          const pct = Math.round((progressEvent.loaded * 100) / progressEvent.total);
          setUploadProgress(pct);
        }
      });

      setShowUploadModal(false);
      setAlertMessage({
        type: 'success',
        text: `${appType === 'partner' ? 'OKJI Partner' : 'OKJI Client'} APK uploaded to S3 successfully!`,
      });
      await fetchBuilds();
    } catch (error) {
      setAlertMessage({
        type: 'danger',
        text: error?.message || 'Failed to upload APK file to S3.',
      });
    } finally {
      setUploading(false);
      setUploadProgress(0);
    }
  };

  const handleDeleteBuild = async (build) => {
    if (
      !window.confirm(
        `Delete ${build.appName} build (${formatExactTimestamp(build.createdAt)})?`,
      )
    ) {
      return;
    }
    try {
      await apkBuildsAPI.delete(build.id);
      setAlertMessage({ type: 'success', text: 'APK build deleted successfully.' });
      await fetchBuilds();
    } catch (error) {
      setAlertMessage({
        type: 'danger',
        text: error?.message || 'Failed to delete APK build.',
      });
    }
  };

  const handleCopyLink = (url, key) => {
    if (!url) return;
    navigator.clipboard.writeText(url);
    setCopiedId(key);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const filteredBuilds =
    filterType === 'all' ? builds : builds.filter((b) => b.appType === filterType);

  const renderLatestCard = (type, build) => {
    const isPartner = type === 'partner';
    const title = isPartner ? 'OKJI Partner App' : 'OKJI Client App';
    const subtitle = isPartner
      ? 'Service Partner Android Application (com.partner.okji)'
      : 'Customer Android Application (com.client.okji)';
    const accentColor = isPartner ? '#0d6efd' : '#dc3545';
    const badgeBg = isPartner ? 'bg-primary-subtle text-primary' : 'bg-danger-subtle text-danger';

    return (
      <div className="col-12 col-lg-6">
        <div
          className="card border-0 shadow-sm h-100"
          style={{ borderTop: `4px solid ${accentColor}`, borderRadius: '14px' }}
        >
          <div className="card-body p-4 d-flex flex-column justify-content-between">
            <div>
              <div className="d-flex align-items-start justify-content-between gap-2 mb-3">
                <div className="d-flex align-items-center gap-3">
                  <div
                    className="d-flex align-items-center justify-content-center rounded-3"
                    style={{
                      width: 52,
                      height: 52,
                      backgroundColor: isPartner ? 'rgba(13,110,253,0.1)' : 'rgba(220,53,69,0.1)',
                      color: accentColor,
                      fontSize: '1.6rem',
                    }}
                  >
                    <i className="bi bi-android2"></i>
                  </div>
                  <div>
                    <div className="d-flex align-items-center gap-2 flex-wrap">
                      <h5 className="mb-0 fw-bold">{title}</h5>
                      <span className={`badge ${badgeBg} fw-semibold`}>
                        {build ? 'Latest Build' : 'No Build Uploaded'}
                      </span>
                      {build?.versionName && (
                        <span className="badge bg-dark-subtle text-dark">
                          v{build.versionName}
                        </span>
                      )}
                    </div>
                    <small className="text-muted">{subtitle}</small>
                  </div>
                </div>

                {canUpload && (
                  <button
                    type="button"
                    className="btn btn-sm btn-outline-secondary d-flex align-items-center gap-1"
                    onClick={() => openUploadFor(type)}
                  >
                    <i className="bi bi-cloud-arrow-up"></i>
                    <span>Upload New</span>
                  </button>
                )}
              </div>

              {build ? (
                <div className="bg-light rounded-3 p-3 mb-3 border">
                  <div className="row g-2 small">
                    <div className="col-12 col-sm-7">
                      <div className="text-muted mb-1">
                        <i className="bi bi-clock-history me-1"></i>
                        Uploaded Timestamp
                      </div>
                      <div className="fw-bold text-dark">
                        {formatExactTimestamp(build.createdAt)}
                        <span className="badge bg-secondary-subtle text-secondary ms-2 fw-normal">
                          {formatRelativeTime(build.createdAt)}
                        </span>
                      </div>
                    </div>
                    <div className="col-6 col-sm-5">
                      <div className="text-muted mb-1">
                        <i className="bi bi-hdd me-1"></i>
                        APK Size
                      </div>
                      <div className="fw-semibold text-dark">{formatFileSize(build.fileSize)}</div>
                    </div>
                    <div className="col-12 col-sm-7 mt-2">
                      <div className="text-muted mb-1">
                        <i className="bi bi-file-earmark-zip me-1"></i>
                        File Name
                      </div>
                      <div className="text-truncate fw-medium" title={build.fileName}>
                        {build.fileName}
                      </div>
                    </div>
                    <div className="col-6 col-sm-5 mt-2">
                      <div className="text-muted mb-1">
                        <i className="bi bi-person-check me-1"></i>
                        Uploaded By
                      </div>
                      <div className="fw-medium">{build.uploadedByName || 'Admin'}</div>
                    </div>
                    {build.releaseNotes && (
                      <div className="col-12 mt-2 pt-2 border-top">
                        <div className="text-muted mb-1">
                          <i className="bi bi-card-text me-1"></i>
                          Release Notes
                        </div>
                        <div className="text-dark">{build.releaseNotes}</div>
                      </div>
                    )}
                  </div>
                </div>
              ) : (
                <div className="bg-light rounded-3 p-4 text-center text-muted mb-3 border">
                  <i className="bi bi-inbox fs-3 d-block mb-1"></i>
                  No {title} APK has been uploaded yet.
                </div>
              )}
            </div>

            {build && (
              <div className="d-flex align-items-center gap-2 flex-wrap">
                <a
                  href={build.downloadUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  download={build.fileName}
                  className={`btn ${isPartner ? 'btn-primary' : 'btn-danger'} flex-grow-1 d-flex align-items-center justify-content-center gap-2 fw-semibold`}
                >
                  <i className="bi bi-download"></i>
                  <span>Download {isPartner ? 'Partner' : 'Client'} APK</span>
                </a>
                <button
                  type="button"
                  className="btn btn-outline-secondary d-flex align-items-center gap-1"
                  onClick={() => handleCopyLink(build.downloadUrl, `latest-${type}`)}
                  title="Copy direct S3/CloudFront download URL"
                >
                  <i
                    className={`bi ${
                      copiedId === `latest-${type}` ? 'bi-check2 text-success' : 'bi-link-45deg'
                    }`}
                  ></i>
                  <span>{copiedId === `latest-${type}` ? 'Copied!' : 'Copy Link'}</span>
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="container-fluid py-4">
      <div className="d-flex flex-wrap align-items-center justify-content-between gap-3 mb-4">
        <div>
          <h4 className="mb-1 fw-bold d-flex align-items-center gap-2">
            <i className="bi bi-android2 text-success"></i>
            <span>APK Builds & Tester Distribution</span>
          </h4>
          <p className="text-muted mb-0 small">
            Download the latest Partner & Client Android APKs with exact build timestamps.
          </p>
        </div>

        <div className="d-flex align-items-center gap-2">
          <button
            type="button"
            className="btn btn-outline-secondary btn-sm d-flex align-items-center gap-1"
            onClick={fetchBuilds}
            disabled={loading}
          >
            <i className="bi bi-arrow-clockwise"></i>
            <span>Refresh</span>
          </button>

          {canUpload && (
            <button
              type="button"
              className="btn btn-primary btn-sm d-flex align-items-center gap-1 fw-semibold"
              onClick={() => openUploadFor('partner')}
            >
              <i className="bi bi-cloud-arrow-up-fill"></i>
              <span>Upload APK to S3</span>
            </button>
          )}
        </div>
      </div>

      {alertMessage && (
        <div
          className={`alert alert-${alertMessage.type} alert-dismissible fade show d-flex align-items-center justify-content-between`}
          role="alert"
        >
          <div>
            <i
              className={`bi ${
                alertMessage.type === 'success'
                  ? 'bi-check-circle-fill'
                  : 'bi-exclamation-triangle-fill'
              } me-2`}
            ></i>
            {alertMessage.text}
          </div>
          <button
            type="button"
            className="btn-close"
            onClick={() => setAlertMessage(null)}
          ></button>
        </div>
      )}

      {/* Latest Partner & Client APK Cards */}
      <div className="row g-4 mb-4">
        {renderLatestCard('partner', latest.partner)}
        {renderLatestCard('client', latest.client)}
      </div>

      {/* Build History Table */}
      <div className="card border-0 shadow-sm" style={{ borderRadius: '14px' }}>
        <div className="card-header bg-white py-3 px-4 d-flex flex-wrap align-items-center justify-content-between gap-2 border-bottom">
          <div className="d-flex align-items-center gap-2">
            <i className="bi bi-clock-history text-secondary"></i>
            <h6 className="mb-0 fw-bold">Uploaded APK Build History</h6>
            <span className="badge bg-secondary-subtle text-secondary">{filteredBuilds.length}</span>
          </div>

          <div className="btn-group btn-group-sm" role="group">
            <button
              type="button"
              className={`btn ${filterType === 'all' ? 'btn-dark' : 'btn-outline-secondary'}`}
              onClick={() => setFilterType('all')}
            >
              All ({builds.length})
            </button>
            <button
              type="button"
              className={`btn ${filterType === 'partner' ? 'btn-primary' : 'btn-outline-secondary'}`}
              onClick={() => setFilterType('partner')}
            >
              Partner App
            </button>
            <button
              type="button"
              className={`btn ${filterType === 'client' ? 'btn-danger' : 'btn-outline-secondary'}`}
              onClick={() => setFilterType('client')}
            >
              Client App
            </button>
          </div>
        </div>

        <div className="card-body p-0">
          {loading ? (
            <div className="p-5 text-center text-muted">
              <div className="spinner-border spinner-border-sm text-primary me-2"></div>
              Loading APK builds...
            </div>
          ) : filteredBuilds.length === 0 ? (
            <div className="p-5 text-center text-muted">
              No APK builds found.
            </div>
          ) : (
            <div className="table-responsive">
              <table className="table table-hover align-middle mb-0">
                <thead className="table-light small text-uppercase text-muted">
                  <tr>
                    <th className="ps-4">ID</th>
                    <th>Application</th>
                    <th>Version</th>
                    <th>Upload Timestamp</th>
                    <th>File Name & Size</th>
                    <th>Release Notes</th>
                    <th>Uploaded By</th>
                    <th className="text-end pe-4">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredBuilds.map((b) => {
                    const isLatest =
                      (b.appType === 'partner' && latest.partner?.id === b.id) ||
                      (b.appType === 'client' && latest.client?.id === b.id);
                    return (
                      <tr key={b.id}>
                        <td className="ps-4 fw-semibold text-muted">#{b.id}</td>
                        <td>
                          <div className="d-flex align-items-center gap-2">
                            <span
                              className={`badge ${
                                b.appType === 'partner'
                                  ? 'bg-primary-subtle text-primary'
                                  : 'bg-danger-subtle text-danger'
                              }`}
                            >
                              {b.appType === 'partner' ? 'Partner App' : 'Client App'}
                            </span>
                            {isLatest && (
                              <span className="badge bg-success-subtle text-success">Latest</span>
                            )}
                          </div>
                        </td>
                        <td>
                          {b.versionName ? (
                            <span className="badge bg-light text-dark border">
                              v{b.versionName}
                            </span>
                          ) : (
                            <span className="text-muted small">—</span>
                          )}
                        </td>
                        <td>
                          <div className="fw-semibold text-dark small">
                            {formatExactTimestamp(b.createdAt)}
                          </div>
                          <small className="text-muted">{formatRelativeTime(b.createdAt)}</small>
                        </td>
                        <td>
                          <div className="small fw-medium text-dark">{b.fileName}</div>
                          <small className="text-muted">{formatFileSize(b.fileSize)}</small>
                        </td>
                        <td style={{ maxWidth: 260 }}>
                          <span className="small text-muted">
                            {b.releaseNotes || '—'}
                          </span>
                        </td>
                        <td className="small">{b.uploadedByName || 'Admin'}</td>
                        <td className="text-end pe-4">
                          <div className="d-inline-flex align-items-center gap-2">
                            <a
                              href={b.downloadUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              download={b.fileName}
                              className="btn btn-sm btn-success d-inline-flex align-items-center gap-1"
                              title="Download APK"
                            >
                              <i className="bi bi-download"></i>
                              <span>Download</span>
                            </a>
                            <button
                              type="button"
                              className="btn btn-sm btn-outline-secondary"
                              onClick={() => handleCopyLink(b.downloadUrl, b.id)}
                              title="Copy download link"
                            >
                              <i
                                className={`bi ${
                                  copiedId === b.id ? 'bi-check2 text-success' : 'bi-link-45deg'
                                }`}
                              ></i>
                            </button>
                            {canDelete && (
                              <button
                                type="button"
                                className="btn btn-sm btn-outline-danger"
                                onClick={() => handleDeleteBuild(b)}
                                title="Delete build"
                              >
                                <i className="bi bi-trash"></i>
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* Upload APK Modal */}
      {showUploadModal && canUpload && (
        <div
          className="modal d-block"
          tabIndex="-1"
          style={{ backgroundColor: 'rgba(0,0,0,0.5)', zIndex: 1055 }}
        >
          <div className="modal-dialog modal-dialog-centered">
            <div className="modal-content border-0 shadow" style={{ borderRadius: '16px' }}>
              <form onSubmit={handleUploadSubmit}>
                <div className="modal-header border-bottom">
                  <h5 className="modal-title fw-bold d-flex align-items-center gap-2">
                    <i className="bi bi-cloud-arrow-up-fill text-primary"></i>
                    <span>Upload APK Build to S3</span>
                  </h5>
                  <button
                    type="button"
                    className="btn-close"
                    onClick={() => !uploading && setShowUploadModal(false)}
                    disabled={uploading}
                  ></button>
                </div>

                <div className="modal-body p-4">
                  <div className="mb-3">
                    <label className="form-label fw-semibold small">Select Application *</label>
                    <div className="d-flex gap-2">
                      <button
                        type="button"
                        className={`btn flex-grow-1 ${
                          appType === 'partner' ? 'btn-primary' : 'btn-outline-secondary'
                        }`}
                        onClick={() => setAppType('partner')}
                        disabled={uploading}
                      >
                        <i className="bi bi-person-workspace me-1"></i>
                        OKJI Partner App
                      </button>
                      <button
                        type="button"
                        className={`btn flex-grow-1 ${
                          appType === 'client' ? 'btn-danger' : 'btn-outline-secondary'
                        }`}
                        onClick={() => setAppType('client')}
                        disabled={uploading}
                      >
                        <i className="bi bi-phone me-1"></i>
                        OKJI Client App
                      </button>
                    </div>
                  </div>

                  <div className="mb-3">
                    <label className="form-label fw-semibold small">APK File (.apk) *</label>
                    <input
                      type="file"
                      accept=".apk,application/vnd.android.package-archive"
                      ref={fileInputRef}
                      className="form-control"
                      onChange={(e) => setSelectedFile(e.target.files?.[0] || null)}
                      disabled={uploading}
                      required
                    />
                    {selectedFile && (
                      <div className="form-text text-success fw-medium mt-1">
                        Selected: {selectedFile.name} ({formatFileSize(selectedFile.size)})
                      </div>
                    )}
                  </div>

                  <div className="mb-3">
                    <label className="form-label fw-semibold small">
                      Version Name <span className="text-muted fw-normal">(Optional)</span>
                    </label>
                    <input
                      type="text"
                      className="form-control"
                      placeholder="e.g. 1.0.0+4"
                      value={versionName}
                      onChange={(e) => setVersionName(e.target.value)}
                      disabled={uploading}
                    />
                  </div>

                  <div className="mb-2">
                    <label className="form-label fw-semibold small">
                      Release / Test Notes <span className="text-muted fw-normal">(Optional)</span>
                    </label>
                    <textarea
                      className="form-control"
                      rows="2"
                      placeholder="e.g. Broadcast beep alert fix & default client notifications"
                      value={releaseNotes}
                      onChange={(e) => setReleaseNotes(e.target.value)}
                      disabled={uploading}
                    ></textarea>
                  </div>

                  {uploading && (
                    <div className="mt-3">
                      <div className="d-flex justify-content-between small fw-semibold mb-1">
                        <span>Uploading to S3...</span>
                        <span>{uploadProgress}%</span>
                      </div>
                      <div className="progress" style={{ height: 10 }}>
                        <div
                          className="progress-bar progress-bar-striped progress-bar-animated bg-primary"
                          role="progressbar"
                          style={{ width: `${uploadProgress}%` }}
                        ></div>
                      </div>
                    </div>
                  )}
                </div>

                <div className="modal-footer border-top">
                  <button
                    type="button"
                    className="btn btn-light"
                    onClick={() => setShowUploadModal(false)}
                    disabled={uploading}
                  >
                    Cancel
                  </button>
                  <button type="submit" className="btn btn-primary fw-semibold" disabled={uploading}>
                    {uploading ? (
                      <>
                        <span className="spinner-border spinner-border-sm me-2"></span>
                        Uploading...
                      </>
                    ) : (
                      <>
                        <i className="bi bi-cloud-arrow-up me-1"></i>
                        Upload APK
                      </>
                    )}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default ApkBuildsPage;
