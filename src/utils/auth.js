import { useState, useEffect } from 'react';
import { rbacAPI } from '../services/api';

/**
 * Decode a JWT token payload safely without external dependencies.
 */
export const decodeTokenPayload = (token) => {
  if (!token || typeof token !== 'string') return null;
  try {
    const parts = token.split('.');
    if (parts.length !== 3) return null;
    const base64Url = parts[1];
    const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
    const jsonPayload = decodeURIComponent(
      atob(base64)
        .split('')
        .map((c) => '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2))
        .join('')
    );
    return JSON.parse(jsonPayload);
  } catch (error) {
    console.warn('Failed to decode JWT payload:', error);
    return null;
  }
};

/**
 * Get the currently logged-in user object from localStorage + JWT payload.
 */
export const getCurrentUser = () => {
  try {
    const token = localStorage.getItem('authToken');
    const tokenPayload = decodeTokenPayload(token);

    const rawUserData = localStorage.getItem('userData');
    const userData = rawUserData ? JSON.parse(rawUserData) : null;

    const rawPrefs = localStorage.getItem('userPreferences');
    const userPrefs = rawPrefs ? JSON.parse(rawPrefs) : null;

    const rawPerms = localStorage.getItem('userPermissions');
    const storedPerms = rawPerms ? JSON.parse(rawPerms) : null;

    const role = userData?.role || userPrefs?.role || tokenPayload?.role || null;
    const normalizedRole = role ? String(role).toLowerCase() : null;

    const permissions =
      normalizedRole === 'super_admin'
        ? ['*']
        : Array.isArray(storedPerms)
          ? storedPerms
          : Array.isArray(userData?.permissions)
            ? userData.permissions
            : [];

    return {
      ...(userData || {}),
      id: tokenPayload?.id || userData?.id || null,
      name: userData?.name || userPrefs?.name || null,
      email: userData?.email || userPrefs?.email || null,
      role: normalizedRole,
      permissions,
    };
  } catch (error) {
    console.warn('Failed to read current user:', error);
    return null;
  }
};

/**
 * Check if the currently logged-in user has the 'super_admin' role.
 */
export const isSuperAdminUser = () => {
  const user = getCurrentUser();
  return user?.role === 'super_admin';
};

/**
 * Check if the currently logged-in user has either 'admin' or 'super_admin' role.
 */
export const isAdminUser = () => {
  const user = getCurrentUser();
  return user?.role === 'admin' || user?.role === 'super_admin';
};

/**
 * Check if the current user has a specific permission code (or at least one of an array of codes).
 * Super Admin (`super_admin`) always returns true.
 */
export const hasPermission = (permissionCode) => {
  if (!permissionCode) return true;
  const user = getCurrentUser();
  if (!user) return false;
  if (user.role === 'super_admin') return true;

  const perms = Array.isArray(user.permissions) ? user.permissions : [];
  if (perms.includes('*')) return true;

  const codes = Array.isArray(permissionCode) ? permissionCode : [permissionCode];
  return codes.some((code) => perms.includes(code));
};

/**
 * Return the first route in the admin panel that the user has permission to view.
 */
export const getFirstAccessibleRoute = () => {
  if (isSuperAdminUser()) return '/dashboard';
  const routePermissions = [
    { path: '/dashboard', perm: 'dashboard.view' },
    { path: '/lead', perm: 'leads.view' },
    { path: '/stories', perm: 'stories.view' },
    { path: '/locality', perm: 'locality.view' },
    { path: '/banner', perm: 'banner.view' },
    { path: '/categories/add', perm: 'categories.view' },
    { path: '/categories/subcategory', perm: 'subcategories.view' },
    { path: '/services', perm: 'services.view' },
    { path: '/client', perm: 'clients.view' },
    { path: '/partner/list', perm: 'partners.view' },
    { path: '/partner/subscription', perm: 'partners.subscriptions.view' },
    { path: '/package', perm: 'packages.view' },
    { path: '/whatsapp-bot', perm: ['settings.view', 'leads.view'] },
    { path: '/apk-builds', perm: ['apk.view', 'apk.upload'] },
    { path: '/settings', perm: 'settings.view' },
  ];
  for (const item of routePermissions) {
    if (hasPermission(item.perm)) {
      return item.path;
    }
  }
  return '/dashboard';
};

/**
 * Fetch the latest role and permissions from the backend and update localStorage.
 */
export const syncMyPermissions = async () => {
  const token = localStorage.getItem('authToken');
  if (!token) return null;

  try {
    const data = await rbacAPI.getMyPermissions();
    if (data) {
      const perms = data.isSuperAdmin ? ['*'] : data.permissions || [];
      localStorage.setItem('userPermissions', JSON.stringify(perms));

      const rawUserData = localStorage.getItem('userData');
      const userData = rawUserData ? JSON.parse(rawUserData) : {};
      if (data.role) {
        userData.role = data.role;
      }
      userData.permissions = perms;
      localStorage.setItem('userData', JSON.stringify(userData));

      window.dispatchEvent(new Event('rbac-permissions-updated'));
      return data;
    }
  } catch (err) {
    // Non-fatal if offline or unauthorized
  }
  return null;
};

/**
 * React hook that re-renders components whenever RBAC permissions are synced/updated.
 */
export const usePermissions = () => {
  const [, setTick] = useState(0);

  useEffect(() => {
    const handleUpdate = () => setTick((t) => t + 1);
    window.addEventListener('rbac-permissions-updated', handleUpdate);
    window.addEventListener('storage', handleUpdate);
    return () => {
      window.removeEventListener('rbac-permissions-updated', handleUpdate);
      window.removeEventListener('storage', handleUpdate);
    };
  }, []);

  const user = getCurrentUser();
  return {
    user,
    role: user?.role || null,
    isSuperAdmin: user?.role === 'super_admin',
    isAdmin: user?.role === 'admin' || user?.role === 'super_admin',
    permissions: user?.permissions || [],
    can: (code) => hasPermission(code),
  };
};
