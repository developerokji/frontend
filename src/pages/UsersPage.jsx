import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { rbacAPI } from '../services/api';
import { usePermissions } from '../utils/auth';
import { isProdEnvironment, patterns } from '../utils/validation';

const METHOD_BADGE_MAP = {
  GET: 'bg-success-subtle text-success border border-success-subtle',
  POST: 'bg-primary-subtle text-primary border border-primary-subtle',
  PATCH: 'bg-warning-subtle text-dark border border-warning-subtle',
  PUT: 'bg-info-subtle text-dark border border-info-subtle',
  DELETE: 'bg-danger-subtle text-danger border border-danger-subtle',
};

const MODULE_ICONS = {
  Dashboard: 'bi-speedometer2',
  Stories: 'bi-book',
  Locality: 'bi-geo-alt',
  Banner: 'bi-image',
  Categories: 'bi-tags',
  Services: 'bi-gear',
  Clients: 'bi-person-badge',
  Partners: 'bi-people',
  Packages: 'bi-box',
  Leads: 'bi-telephone',
  Settings: 'bi-sliders',
};

const UsersPage = () => {
  const { user: currentUser, isSuperAdmin } = usePermissions();

  const [admins, setAdmins] = useState([]);
  const [catalog, setCatalog] = useState([]);
  const [groupedCatalog, setGroupedCatalog] = useState({});
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [successMsg, setSuccessMsg] = useState(null);

  // Add / Edit Admin User Modal State
  const [showUserModal, setShowUserModal] = useState(false);
  const [editMode, setEditMode] = useState(false);
  const [userSaving, setUserSaving] = useState(false);
  const [userForm, setUserForm] = useState({
    id: null,
    name: '',
    email: '',
    phone: '',
    password: '',
    role: 'admin',
    accountStatus: 'active',
  });

  // RBAC Permissions Matrix Modal State
  const [showPermModal, setShowPermModal] = useState(false);
  const [targetAdmin, setTargetAdmin] = useState(null);
  const [selectedPerms, setSelectedPerms] = useState([]);
  const [permSearch, setPermSearch] = useState('');
  const [permSaving, setPermSaving] = useState(false);

  const loadRbacData = useCallback(async () => {
    if (!isSuperAdmin) return;
    setLoading(true);
    setError(null);
    try {
      const [adminsList, catalogData] = await Promise.all([
        rbacAPI.getAdmins(),
        rbacAPI.getPermissionsCatalog(),
      ]);
      setAdmins(Array.isArray(adminsList) ? adminsList : []);
      setCatalog(Array.isArray(catalogData?.permissions) ? catalogData.permissions : []);
      setGroupedCatalog(catalogData?.groupedByModule || {});
    } catch (err) {
      console.error('Failed to load RBAC data:', err);
      setError(
        err.response?.data?.message || err.message || 'Failed to load Admin & RBAC permissions.'
      );
    } finally {
      setLoading(false);
    }
  }, [isSuperAdmin]);

  useEffect(() => {
    loadRbacData();
  }, [loadRbacData]);

  const allPermissionCodes = useMemo(() => catalog.map((p) => p.code), [catalog]);
  const viewOnlyPermissionCodes = useMemo(
    () => catalog.filter((p) => p.code.endsWith('.view')).map((p) => p.code),
    [catalog]
  );

  // ─── Open Add Admin Modal ───────────────────────────────────────────────────
  const handleOpenAddAdmin = () => {
    setEditMode(false);
    setUserForm({
      id: null,
      name: '',
      email: '',
      phone: '',
      password: '',
      role: 'admin',
      accountStatus: 'active',
    });
    setError(null);
    setShowUserModal(true);
  };

  // ─── Open Edit Admin Modal ──────────────────────────────────────────────────
  const handleOpenEditAdmin = (adminRecord) => {
    setEditMode(true);
    setUserForm({
      id: adminRecord.id,
      name: adminRecord.name || '',
      email: adminRecord.email || '',
      phone: adminRecord.phone || '',
      password: '',
      role: adminRecord.role || 'admin',
      accountStatus: adminRecord.accountStatus || 'active',
    });
    setError(null);
    setShowUserModal(true);
  };

  // ─── Save Admin User (Create / Update) ──────────────────────────────────────
  const handleSaveAdminUser = async (e) => {
    e.preventDefault();
    const isProd = isProdEnvironment();
    const pwd = String(userForm.password || '').trim();

    if (!editMode && !pwd) {
      setError('Password is required.');
      return;
    }

    if (isProd && pwd && !patterns.password.test(pwd)) {
      setError(
        'Production Password Policy: Password must be at least 8 characters and include uppercase, lowercase, number, and special character.'
      );
      return;
    }

    setUserSaving(true);
    setError(null);
    setSuccessMsg(null);
    try {
      if (editMode && userForm.id) {
        const payload = {
          name: userForm.name,
          email: userForm.email,
          phone: userForm.phone,
          role: userForm.role,
          accountStatus: userForm.accountStatus,
        };
        if (userForm.password && userForm.password.trim()) {
          payload.password = userForm.password.trim();
        }
        await rbacAPI.updateAdmin(userForm.id, payload);
        setSuccessMsg(`Admin "${userForm.name}" updated successfully.`);
      } else {
        const created = await rbacAPI.createAdmin({
          name: userForm.name,
          email: userForm.email,
          phone: userForm.phone,
          password: userForm.password,
          role: userForm.role,
          accountStatus: userForm.accountStatus,
          permissions: viewOnlyPermissionCodes, // Default view-only permissions for new admin
        });
        setSuccessMsg(
          `Admin "${created.name || userForm.name}" created! Click "Configure Permissions" to customize their button & API access.`
        );
      }
      setShowUserModal(false);
      await loadRbacData();
    } catch (err) {
      setError(err.response?.data?.message || err.message || 'Failed to save admin user.');
    } finally {
      setUserSaving(false);
    }
  };

  // ─── Delete Admin User ──────────────────────────────────────────────────────
  const handleDeleteAdmin = async (adminRecord) => {
    if (Number(adminRecord.id) === Number(currentUser?.id)) {
      alert('You cannot delete your own Super Admin account.');
      return;
    }
    if (
      !window.confirm(
        `Are you sure you want to delete admin "${adminRecord.name}" (${adminRecord.email})?`
      )
    ) {
      return;
    }

    try {
      setError(null);
      setSuccessMsg(null);
      await rbacAPI.deleteAdmin(adminRecord.id);
      setSuccessMsg(`Admin "${adminRecord.name}" deleted successfully.`);
      await loadRbacData();
    } catch (err) {
      setError(err.response?.data?.message || err.message || 'Failed to delete admin user.');
    }
  };

  // ─── Open Granular Button & API Permission Matrix Modal ─────────────────────
  const handleOpenPermissionsModal = (adminRecord) => {
    setTargetAdmin(adminRecord);
    const currentCodes =
      adminRecord.role === 'super_admin' || adminRecord.permissions?.includes('*')
        ? [...allPermissionCodes]
        : [...(adminRecord.permissions || [])];
    setSelectedPerms(currentCodes);
    setPermSearch('');
    setShowPermModal(true);
  };

  const handleTogglePermission = (code) => {
    setSelectedPerms((prev) =>
      prev.includes(code) ? prev.filter((c) => c !== code) : [...prev, code]
    );
  };

  const handleToggleModulePermissions = (modulePerms) => {
    const moduleCodes = modulePerms.map((p) => p.code);
    const allSelected = moduleCodes.every((code) => selectedPerms.includes(code));
    if (allSelected) {
      setSelectedPerms((prev) => prev.filter((code) => !moduleCodes.includes(code)));
    } else {
      setSelectedPerms((prev) => [...new Set([...prev, ...moduleCodes])]);
    }
  };

  const handleSavePermissions = async () => {
    if (!targetAdmin) return;
    setPermSaving(true);
    setError(null);
    setSuccessMsg(null);
    try {
      await rbacAPI.updateAdminPermissions(targetAdmin.id, selectedPerms);
      setSuccessMsg(
        `Updated button & API permissions for "${targetAdmin.name}" (${selectedPerms.length} / ${allPermissionCodes.length} permissions granted).`
      );
      setShowPermModal(false);
      await loadRbacData();
    } catch (err) {
      setError(
        err.response?.data?.message || err.message || 'Failed to update admin permissions.'
      );
    } finally {
      setPermSaving(false);
    }
  };

  const filteredGroupedCatalog = useMemo(() => {
    const q = permSearch.trim().toLowerCase();
    if (!q) return groupedCatalog;
    const result = {};
    for (const [mod, items] of Object.entries(groupedCatalog)) {
      const matched = items.filter(
        (p) =>
          p.buttonLabel.toLowerCase().includes(q) ||
          p.code.toLowerCase().includes(q) ||
          p.module.toLowerCase().includes(q) ||
          p.apiEndpoint.toLowerCase().includes(q) ||
          (p.description && p.description.toLowerCase().includes(q))
      );
      if (matched.length > 0) {
        result[mod] = matched;
      }
    }
    return result;
  }, [groupedCatalog, permSearch]);

  if (!isSuperAdmin) {
    return (
      <div className="container-fluid p-4">
        <div className="alert alert-danger d-flex align-items-center gap-2">
          <i className="bi bi-shield-lock-fill fs-4"></i>
          <div>
            <strong>Access Restricted:</strong> Only <code>super_admin</code> can manage Admin
            accounts and RBAC button/API permissions.
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="container-fluid p-2 p-md-3 p-xl-4 w-100 min-w-0">
      {/* Header */}
      <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
        <div>
          <h4 className="fw-bold mb-1">
            <i className="bi bi-shield-lock text-primary me-2"></i>
            Admin &amp; RBAC Permission Management
          </h4>
          <p className="text-muted small mb-0">
            Super Admin has unrestricted access to all features. Create Admin accounts and assign
            granular permissions for every button and its associated API endpoint.
          </p>
        </div>
        <div className="d-flex gap-2">
          <button
            type="button"
            className="btn btn-sm btn-outline-secondary"
            onClick={loadRbacData}
            disabled={loading}
          >
            <i className="bi bi-arrow-clockwise me-1"></i>
            Refresh
          </button>
          <button
            type="button"
            className="btn btn-sm btn-primary fw-semibold"
            onClick={handleOpenAddAdmin}
          >
            <i className="bi bi-person-plus-fill me-1"></i>
            Add New Admin
          </button>
        </div>
      </div>

      {error && (
        <div className="alert alert-danger alert-dismissible fade show" role="alert">
          <i className="bi bi-exclamation-triangle-fill me-2"></i>
          {error}
          <button type="button" className="btn-close" onClick={() => setError(null)}></button>
        </div>
      )}

      {successMsg && (
        <div className="alert alert-success alert-dismissible fade show" role="alert">
          <i className="bi bi-check-circle-fill me-2"></i>
          {successMsg}
          <button type="button" className="btn-close" onClick={() => setSuccessMsg(null)}></button>
        </div>
      )}

      {/* Admins Table */}
      <div className="card shadow-sm border-0">
        <div className="card-body p-0">
          {loading ? (
            <div className="text-center py-5">
              <div className="spinner-border text-primary me-2" role="status"></div>
              <span className="text-muted">Loading Admin accounts &amp; RBAC catalog...</span>
            </div>
          ) : (
            <div className="table-responsive">
              <table className="table table-hover align-middle mb-0">
                <thead className="table-light">
                  <tr>
                    <th className="ps-3">ID</th>
                    <th>Admin Name</th>
                    <th>Email / Phone</th>
                    <th>Role</th>
                    <th>Status</th>
                    <th>Granted Button &amp; API Permissions</th>
                    <th className="text-end pe-3">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {admins.length === 0 ? (
                    <tr>
                      <td colSpan="7" className="text-center py-4 text-muted">
                        No admin accounts found.
                      </td>
                    </tr>
                  ) : (
                    admins.map((adm) => {
                      const isSuper = adm.role === 'super_admin';
                      const permCount = isSuper
                        ? allPermissionCodes.length
                        : (adm.permissions || []).length;

                      return (
                        <tr key={adm.id}>
                          <td className="ps-3 fw-semibold text-muted">#{adm.id}</td>
                          <td>
                            <div className="fw-semibold">{adm.name}</div>
                            {Number(adm.id) === Number(currentUser?.id) && (
                              <span className="badge bg-info-subtle text-dark border small">
                                You
                              </span>
                            )}
                          </td>
                          <td>
                            <div>{adm.email}</div>
                            {adm.phone && <div className="text-muted small">{adm.phone}</div>}
                          </td>
                          <td>
                            {isSuper ? (
                              <span className="badge bg-danger-subtle text-danger border border-danger fw-semibold">
                                <i className="bi bi-shield-lock-fill me-1"></i>
                                Super Admin
                              </span>
                            ) : (
                              <span className="badge bg-primary-subtle text-primary border border-primary fw-semibold">
                                <i className="bi bi-person-gear me-1"></i>
                                Admin
                              </span>
                            )}
                          </td>
                          <td>
                            <span
                              className={`badge ${
                                adm.accountStatus === 'active'
                                  ? 'bg-success-subtle text-success border border-success'
                                  : 'bg-secondary-subtle text-secondary border'
                              } text-capitalize`}
                            >
                              {adm.accountStatus || 'active'}
                            </span>
                          </td>
                          <td>
                            {isSuper ? (
                              <span className="badge bg-success-subtle text-success border border-success">
                                <i className="bi bi-unlock-fill me-1"></i>
                                Full Access ({allPermissionCodes.length} / {allPermissionCodes.length}{' '}
                                Buttons &amp; APIs)
                              </span>
                            ) : (
                              <span
                                className={`badge ${
                                  permCount > 0
                                    ? 'bg-primary-subtle text-primary border border-primary'
                                    : 'bg-warning-subtle text-dark border border-warning'
                                }`}
                              >
                                {permCount} / {allPermissionCodes.length} Buttons &amp; APIs Granted
                              </span>
                            )}
                          </td>
                          <td className="text-end pe-3">
                            <div className="d-inline-flex align-items-center gap-1">
                              {!isSuper && (
                                <button
                                  type="button"
                                  className="btn btn-sm btn-primary"
                                  onClick={() => handleOpenPermissionsModal(adm)}
                                  title="Configure Button & API Permissions"
                                >
                                  <i className="bi bi-shield-check me-1"></i>
                                  Permissions
                                </button>
                              )}
                              <button
                                type="button"
                                className="btn btn-sm btn-outline-secondary"
                                onClick={() => handleOpenEditAdmin(adm)}
                                title="Edit Admin Profile / Role"
                              >
                                <i className="bi bi-pencil"></i>
                              </button>
                              {Number(adm.id) !== Number(currentUser?.id) && (
                                <button
                                  type="button"
                                  className="btn btn-sm btn-outline-danger"
                                  onClick={() => handleDeleteAdmin(adm)}
                                  title="Delete Admin"
                                >
                                  <i className="bi bi-trash"></i>
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* ==================== MODAL 1: ADD / EDIT ADMIN USER ==================== */}
      {showUserModal && (
        <div
          className="modal fade show"
          style={{ display: 'block', backgroundColor: 'rgba(0,0,0,0.5)' }}
          tabIndex="-1"
        >
          <div className="modal-dialog modal-dialog-centered">
            <div className="modal-content">
              <form onSubmit={handleSaveAdminUser}>
                <div className="modal-header bg-light">
                  <h5 className="modal-title fw-bold text-primary">
                    <i
                      className={`bi ${
                        editMode ? 'bi-pencil-square' : 'bi-person-plus-fill'
                      } me-2`}
                    ></i>
                    {editMode ? `Edit Admin #${userForm.id}` : 'Create New Admin Account'}
                  </h5>
                  <button
                    type="button"
                    className="btn-close"
                    onClick={() => setShowUserModal(false)}
                  ></button>
                </div>
                <div className="modal-body">
                  <div className="mb-3">
                    <label className="form-label fw-semibold">Full Name *</label>
                    <input
                      type="text"
                      className="form-control"
                      required
                      placeholder="e.g., Rahul Sharma"
                      value={userForm.name}
                      onChange={(e) => setUserForm({ ...userForm, name: e.target.value })}
                    />
                  </div>
                  <div className="mb-3">
                    <label className="form-label fw-semibold">Email Address *</label>
                    <input
                      type="email"
                      className="form-control"
                      required
                      placeholder="e.g., rahul_admin@okji.com"
                      value={userForm.email}
                      onChange={(e) => setUserForm({ ...userForm, email: e.target.value })}
                    />
                  </div>
                  <div className="mb-3">
                    <label className="form-label fw-semibold">Phone Number</label>
                    <input
                      type="text"
                      className="form-control"
                      placeholder="10-digit mobile number"
                      value={userForm.phone}
                      onChange={(e) => setUserForm({ ...userForm, phone: e.target.value })}
                    />
                  </div>
                  <div className="mb-3">
                    <label className="form-label fw-semibold">
                      {editMode ? 'New Password (leave blank to keep current)' : 'Password *'}
                    </label>
                    <input
                      type="password"
                      className="form-control"
                      required={!editMode}
                      minLength={isProdEnvironment() ? 8 : 1}
                      placeholder={
                        isProdEnvironment()
                          ? '8+ chars (uppercase, lowercase, number & symbol)'
                          : 'Enter password (no policy restriction on dev)'
                      }
                      value={userForm.password}
                      onChange={(e) => setUserForm({ ...userForm, password: e.target.value })}
                    />
                    {isProdEnvironment() && (
                      <div className="form-text small">
                        Must be at least 8 characters with uppercase, lowercase, number, and special
                        character.
                      </div>
                    )}
                  </div>
                  <div className="row g-3">
                    <div className="col-6">
                      <label className="form-label fw-semibold">Role</label>
                      <select
                        className="form-select"
                        value={userForm.role}
                        onChange={(e) => setUserForm({ ...userForm, role: e.target.value })}
                      >
                        <option value="admin">Admin (Custom RBAC)</option>
                        <option value="super_admin">Super Admin (Full Access)</option>
                      </select>
                    </div>
                    <div className="col-6">
                      <label className="form-label fw-semibold">Account Status</label>
                      <select
                        className="form-select"
                        value={userForm.accountStatus}
                        onChange={(e) =>
                          setUserForm({ ...userForm, accountStatus: e.target.value })
                        }
                      >
                        <option value="active">Active</option>
                        <option value="inactive">Inactive</option>
                        <option value="suspended">Suspended</option>
                      </select>
                    </div>
                  </div>
                </div>
                <div className="modal-footer bg-light">
                  <button
                    type="button"
                    className="btn btn-secondary"
                    onClick={() => setShowUserModal(false)}
                    disabled={userSaving}
                  >
                    Cancel
                  </button>
                  <button type="submit" className="btn btn-primary fw-semibold" disabled={userSaving}>
                    {userSaving ? (
                      <>
                        <span className="spinner-border spinner-border-sm me-2"></span>
                        Saving...
                      </>
                    ) : editMode ? (
                      'Save Changes'
                    ) : (
                      'Create Admin'
                    )}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* ==================== MODAL 2: GRANULAR BUTTON & API PERMISSIONS MATRIX ==================== */}
      {showPermModal && targetAdmin && (
        <div
          className="modal fade show"
          style={{ display: 'block', backgroundColor: 'rgba(0,0,0,0.5)' }}
          tabIndex="-1"
        >
          <div className="modal-dialog modal-dialog-centered modal-xl modal-dialog-scrollable">
            <div className="modal-content">
              <div className="modal-header bg-light">
                <div>
                  <h5 className="modal-title fw-bold text-primary mb-1">
                    <i className="bi bi-shield-check me-2"></i>
                    Button &amp; API Permissions for {targetAdmin.name}
                  </h5>
                  <div className="small text-muted">
                    Email: <strong>{targetAdmin.email}</strong> &bull; Granted:{' '}
                    <span className="badge bg-primary">
                      {selectedPerms.length} / {allPermissionCodes.length} Permissions
                    </span>
                  </div>
                </div>
                <button
                  type="button"
                  className="btn-close"
                  onClick={() => setShowPermModal(false)}
                ></button>
              </div>

              {/* Toolbar: Search + Quick Presets */}
              <div className="px-4 py-3 bg-white border-bottom d-flex flex-wrap justify-content-between align-items-center gap-2">
                <div className="input-group input-group-sm" style={{ maxWidth: '360px' }}>
                  <span className="input-group-text bg-light">
                    <i className="bi bi-search"></i>
                  </span>
                  <input
                    type="text"
                    className="form-control"
                    placeholder="Filter by button, module, or API endpoint..."
                    value={permSearch}
                    onChange={(e) => setPermSearch(e.target.value)}
                  />
                  {permSearch && (
                    <button
                      type="button"
                      className="btn btn-outline-secondary"
                      onClick={() => setPermSearch('')}
                    >
                      <i className="bi bi-x"></i>
                    </button>
                  )}
                </div>

                <div className="d-flex flex-wrap gap-2">
                  <button
                    type="button"
                    className="btn btn-sm btn-outline-success fw-semibold"
                    onClick={() => setSelectedPerms([...allPermissionCodes])}
                  >
                    <i className="bi bi-check2-all me-1"></i>
                    Grant All ({allPermissionCodes.length})
                  </button>
                  <button
                    type="button"
                    className="btn btn-sm btn-outline-info text-dark fw-semibold"
                    onClick={() => setSelectedPerms([...viewOnlyPermissionCodes])}
                  >
                    <i className="bi bi-eye me-1"></i>
                    View-Only Preset ({viewOnlyPermissionCodes.length})
                  </button>
                  <button
                    type="button"
                    className="btn btn-sm btn-outline-danger fw-semibold"
                    onClick={() => setSelectedPerms([])}
                  >
                    <i className="bi bi-x-circle me-1"></i>
                    Revoke All
                  </button>
                </div>
              </div>

              <div className="modal-body bg-light">
                <div className="d-flex flex-column gap-3">
                  {Object.entries(filteredGroupedCatalog).map(([moduleName, modulePerms]) => {
                    const enabledInModule = modulePerms.filter((p) =>
                      selectedPerms.includes(p.code)
                    ).length;
                    const allModuleEnabled =
                      modulePerms.length > 0 && enabledInModule === modulePerms.length;

                    return (
                      <div key={moduleName} className="card border shadow-sm">
                        <div className="card-header bg-white d-flex flex-wrap justify-content-between align-items-center py-2 px-3">
                          <div className="d-flex align-items-center gap-2">
                            <i
                              className={`bi ${
                                MODULE_ICONS[moduleName] || 'bi-folder'
                              } text-primary fs-5`}
                            ></i>
                            <span className="fw-bold">{moduleName} Module</span>
                            <span className="badge bg-secondary-subtle text-dark border">
                              {enabledInModule} / {modulePerms.length} Enabled
                            </span>
                          </div>
                          <div className="form-check form-switch mb-0">
                            <input
                              className="form-check-input"
                              type="checkbox"
                              id={`mod-toggle-${moduleName}`}
                              checked={allModuleEnabled}
                              onChange={() => handleToggleModulePermissions(modulePerms)}
                              style={{ cursor: 'pointer' }}
                            />
                            <label
                              className="form-check-label small fw-semibold"
                              htmlFor={`mod-toggle-${moduleName}`}
                              style={{ cursor: 'pointer' }}
                            >
                              {allModuleEnabled ? 'Deselect All in Module' : 'Select All in Module'}
                            </label>
                          </div>
                        </div>

                        <div className="card-body p-0">
                          <div className="table-responsive">
                            <table className="table table-sm table-hover align-middle mb-0">
                              <thead className="table-light small">
                                <tr>
                                  <th style={{ width: '60px' }} className="text-center">
                                    Allow
                                  </th>
                                  <th style={{ width: '270px' }}>Button / UI Action</th>
                                  <th style={{ width: '190px' }}>Permission Key</th>
                                  <th style={{ width: '280px' }}>Associated Backend API</th>
                                  <th>Description</th>
                                </tr>
                              </thead>
                              <tbody>
                                {modulePerms.map((perm) => {
                                  const isChecked = selectedPerms.includes(perm.code);
                                  const methodBadge =
                                    METHOD_BADGE_MAP[perm.apiMethod] ||
                                    'bg-secondary-subtle text-dark border';

                                  return (
                                    <tr
                                      key={perm.code}
                                      className={isChecked ? 'table-primary bg-opacity-10' : ''}
                                      style={{ cursor: 'pointer' }}
                                      onClick={() => handleTogglePermission(perm.code)}
                                    >
                                      <td
                                        className="text-center"
                                        onClick={(e) => e.stopPropagation()}
                                      >
                                        <input
                                          type="checkbox"
                                          className="form-check-input"
                                          checked={isChecked}
                                          onChange={() => handleTogglePermission(perm.code)}
                                          style={{ cursor: 'pointer' }}
                                        />
                                      </td>
                                      <td className="fw-semibold">
                                        <i
                                          className={`bi ${
                                            isChecked
                                              ? 'bi-check-circle-fill text-success'
                                              : 'bi-dash-circle text-muted'
                                          } me-2`}
                                        ></i>
                                        {perm.buttonLabel}
                                      </td>
                                      <td>
                                        <code className="small text-dark bg-light px-2 py-1 rounded border">
                                          {perm.code}
                                        </code>
                                      </td>
                                      <td>
                                        <span className={`badge ${methodBadge} me-2`}>
                                          {perm.apiMethod}
                                        </span>
                                        <code className="small text-muted">{perm.apiEndpoint}</code>
                                      </td>
                                      <td className="small text-muted">
                                        {perm.description || '-'}
                                      </td>
                                    </tr>
                                  );
                                })}
                              </tbody>
                            </table>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="modal-footer bg-white border-top d-flex justify-content-between">
                <div className="small text-muted">
                  <i className="bi bi-info-circle me-1"></i>
                  Unchecked buttons will be hidden in the UI for <strong>{targetAdmin.name}</strong>{' '}
                  and blocked with <code>403 Forbidden</code> on the backend API.
                </div>
                <div className="d-flex gap-2">
                  <button
                    type="button"
                    className="btn btn-secondary"
                    onClick={() => setShowPermModal(false)}
                    disabled={permSaving}
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    className="btn btn-primary fw-semibold"
                    onClick={handleSavePermissions}
                    disabled={permSaving}
                  >
                    {permSaving ? (
                      <>
                        <span className="spinner-border spinner-border-sm me-2"></span>
                        Saving Permissions...
                      </>
                    ) : (
                      <>
                        <i className="bi bi-check2-circle me-2"></i>
                        Save Permissions ({selectedPerms.length})
                      </>
                    )}
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default UsersPage;
