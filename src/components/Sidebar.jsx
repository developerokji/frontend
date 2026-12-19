import React, { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { usePermissions } from '../utils/auth';

const menuItems = [
  { icon: 'bi-speedometer2', text: 'Dashboard', path: '/dashboard', permission: 'dashboard.view' },
  { icon: 'bi-book', text: 'Stories', path: '/stories', permission: 'stories.view' },
  { icon: 'bi-geo-alt', text: 'Locality', path: '/locality', permission: 'locality.view' },
  { icon: 'bi-image', text: 'Banner', path: '/banner', permission: 'banner.view' },
  {
    icon: 'bi-tags',
    text: 'Categories',
    path: '/categories',
    hasSubmenu: true,
    permission: ['categories.view', 'subcategories.view'],
  },
  { icon: 'bi-gear', text: 'Services', path: '/services', permission: 'services.view' },
  { icon: 'bi-person-badge', text: 'Client', path: '/client', permission: 'clients.view' },
  {
    icon: 'bi-people',
    text: 'Partner',
    path: '/partner',
    hasSubmenu: true,
    permission: ['partners.view', 'partners.subscriptions.view'],
  },
  { icon: 'bi-box', text: 'Package', path: '/package', permission: 'packages.view' },
  { icon: 'bi-telephone', text: 'Lead', path: '/lead', permission: 'leads.view' },
  {
    icon: 'bi-whatsapp',
    text: 'WhatsApp AI Bot',
    path: '/whatsapp-bot',
    permission: ['settings.view', 'leads.view'],
  },
  {
    icon: 'bi-android2',
    text: 'APK Builds',
    path: '/apk-builds',
    permission: ['apk.view', 'apk.upload'],
  },
  { icon: 'bi-sliders', text: 'Settings', path: '/settings', permission: 'settings.view' },
  {
    icon: 'bi-shield-lock',
    text: 'Admin & RBAC',
    path: '/users',
    superAdminOnly: true,
  },
];

const submenus = {
  Partner: [
    {
      icon: 'bi-list-check',
      text: 'Partner List',
      path: '/partner/list',
      permission: 'partners.view',
    },
    {
      icon: 'bi-card-checklist',
      text: 'Subscription Partner',
      path: '/partner/subscription',
      permission: 'partners.subscriptions.view',
    },
    {
      icon: 'bi-clock-history',
      text: 'Expire Partner',
      path: '/partner/expire',
      permission: 'partners.subscriptions.view',
    },
  ],
  Categories: [
    {
      icon: 'bi-plus-circle',
      text: 'Add Category',
      path: '/categories/add',
      permission: 'categories.view',
    },
    {
      icon: 'bi-plus-square',
      text: 'Add Sub Category',
      path: '/categories/subcategory',
      permission: 'subcategories.view',
    },
  ],
};

/**
 * Side navigation. On lg+ it is a fixed column; below lg it is an off-canvas
 * drawer controlled by `open` / `onClose` (see App.css .app-sidebar).
 */
const Sidebar = ({ id = 'app-sidebar', open = false, onClose }) => {
  const location = useLocation();
  const { isSuperAdmin, can } = usePermissions();

  const visibleMenuItems = menuItems.filter((item) => {
    if (item.superAdminOnly) return isSuperAdmin;
    if (item.permission) return can(item.permission);
    return true;
  });

  // Start with the section that contains the current page expanded.
  const [expanded, setExpanded] = useState(() => ({
    Partner: location.pathname.startsWith('/partner'),
    Categories: location.pathname.startsWith('/categories'),
  }));

  const toggle = (name) => setExpanded((prev) => ({ ...prev, [name]: !prev[name] }));

  return (
    <aside
      id={id}
      className={`app-sidebar d-flex flex-column px-3 bg-light border-end ${open ? 'is-open' : ''}`}
      aria-label="Main navigation"
    >
      <div className="d-flex align-items-start mb-4">
        <Link
          to="/dashboard"
          className="app-sidebar-logo d-block"
          aria-label="OKJI dashboard"
        ></Link>
        <button
          type="button"
          className="btn-close d-lg-none flex-shrink-0"
          aria-label="Close menu"
          onClick={onClose}
        ></button>
      </div>

      <nav>
        <ul className="nav nav-pills flex-column mb-auto">
          {visibleMenuItems.map((item) => {
            if (!item.hasSubmenu) {
              return (
                <li className="nav-item" key={item.path}>
                  <Link
                    to={item.path}
                    className={`nav-link ${location.pathname === item.path ? 'active' : 'text-dark'}`}
                    aria-current={location.pathname === item.path ? 'page' : undefined}
                  >
                    <i className={`bi ${item.icon} me-2`} aria-hidden="true"></i>
                    {item.text}
                  </Link>
                </li>
              );
            }

            const visibleSubItems = (submenus[item.text] || []).filter((sub) =>
              sub.permission ? can(sub.permission) : true
            );
            if (visibleSubItems.length === 0) return null;

            const isOpen = expanded[item.text];
            const submenuId = `${id}-${item.text.toLowerCase()}`;
            return (
              <li className="nav-item" key={item.path}>
                <button
                  type="button"
                  className={`nav-link d-flex align-items-center justify-content-between w-100 border-0 ${
                    location.pathname.startsWith(item.path)
                      ? 'active'
                      : 'text-dark bg-transparent'
                  }`}
                  onClick={() => toggle(item.text)}
                  aria-expanded={isOpen}
                  aria-controls={submenuId}
                >
                  <span className="d-flex align-items-center">
                    <i className={`bi ${item.icon} me-2`} aria-hidden="true"></i>
                    {item.text}
                  </span>
                  <i
                    className={`bi ${isOpen ? 'bi-chevron-up' : 'bi-chevron-down'}`}
                    aria-hidden="true"
                  ></i>
                </button>
                {isOpen && (
                  <ul id={submenuId} className="nav nav-pills flex-column ms-3 mt-1">
                    {visibleSubItems.map((sub) => (
                      <li className="nav-item" key={sub.path}>
                        <Link
                          to={sub.path}
                          className={`nav-link ${location.pathname === sub.path ? 'active' : 'text-dark'}`}
                          aria-current={location.pathname === sub.path ? 'page' : undefined}
                        >
                          <i className={`bi ${sub.icon} me-2`} aria-hidden="true"></i>
                          {sub.text}
                        </Link>
                      </li>
                    ))}
                  </ul>
                )}
              </li>
            );
          })}
        </ul>
      </nav>
    </aside>
  );
};

export default Sidebar;
