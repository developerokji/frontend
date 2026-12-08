import React from 'react';
import LogoutButton from './common/LogoutButton';
import { usePermissions } from '../utils/auth';

const Navbar = ({ onToggleSidebar, sidebarOpen = false, sidebarId = 'app-sidebar' }) => {
  const { user: currentUser, isSuperAdmin } = usePermissions();
  const displayName = currentUser?.name || currentUser?.email || 'User';
  const roleLabel = isSuperAdmin
    ? 'SUPER ADMIN'
    : currentUser?.role
      ? currentUser.role.replace('_', ' ').toUpperCase()
      : null;

  return (
    <nav className="app-navbar navbar navbar-light bg-white border-bottom flex-shrink-0">
      <div className="container-fluid flex-nowrap gap-2">
        <button
          type="button"
          className="btn btn-outline-secondary btn-sm d-lg-none"
          onClick={onToggleSidebar}
          aria-controls={sidebarId}
          aria-expanded={sidebarOpen}
          aria-label={sidebarOpen ? 'Close menu' : 'Open menu'}
        >
          <i className="bi bi-list fs-5" aria-hidden="true"></i>
        </button>

        <div className="ms-auto d-flex align-items-center gap-3 min-w-0">
          <small className="text-muted text-truncate d-flex align-items-center gap-2">
            <span>
              <i className="bi bi-person-circle me-1" aria-hidden="true"></i>
              {displayName}
            </span>
            {roleLabel && (
              <span
                className={`badge rounded-pill ${
                  isSuperAdmin
                    ? 'bg-danger-subtle text-danger border border-danger-subtle fw-bold'
                    : currentUser?.role === 'admin'
                      ? 'bg-primary-subtle text-primary border border-primary-subtle'
                      : 'bg-secondary-subtle text-secondary'
                }`}
              >
                {isSuperAdmin && <i className="bi bi-shield-lock-fill me-1"></i>}
                {roleLabel}
              </span>
            )}
          </small>
          <LogoutButton />
        </div>
      </div>
    </nav>
  );
};

export default Navbar;
