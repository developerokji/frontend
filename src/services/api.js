import apiClient, { api } from './apiClient';

export { api };

// Stories API
export const storiesAPI = {
  getAll: async (page = 1, limit = 25, search = '') => {
    console.log('Fetching stories with params:', { page, limit, search });
    try {
      const response = await api.get('/stories', {
        params: { page, limit, search }
      });
      return response.data;
    } catch (error) {
      console.error('Stories API Error:', error);
      throw error;
    }
  },


  create: async (storyData) => {
    try {
      const response = await api.post('/stories', storyData);
      return response;
    } catch (error) {
      console.error('Create Story Error:', error);
      throw error;
    }
  },

  update: async (id, storyData) => {
    try {
      const response = await api.patch(`/stories/${id}`, storyData);
      return response;
    } catch (error) {
      console.error('Update Story Error:', error);
      throw error;
    }
  },

  delete: async (id) => {
    try {
      const response = await api.delete(`/stories/${id}`);
      return response;
    } catch (error) {
      console.error('Delete Story Error:', error);
      throw error;
    }
  }
};

// Auth API
export const authAPI = {
  login: async (credentials) => {
    try {
      const response = await api.post('/auth/login', credentials);
      return response;
    } catch (error) {
      console.error('Login API Error:', error);
      throw error;
    }
  },

  refreshToken: async (refreshToken) => {
    try {
      const tokenToUse = refreshToken || localStorage.getItem('refreshToken');
      const response = await api.post('/auth/refresh-token', {
        refreshToken: tokenToUse,
      });
      if (response?.data?.token) {
        localStorage.setItem('authToken', response.data.token);
      }
      if (response?.data?.refreshToken) {
        localStorage.setItem('refreshToken', response.data.refreshToken);
      }
      return response;
    } catch (error) {
      console.error('Refresh Token API Error:', error);
      throw error;
    }
  },

  logout: async () => {
    try {
      const refreshToken = localStorage.getItem('refreshToken');
      await api.post('/auth/logout', { refreshToken }).catch(() => {});
      const response = await api.post('/users/logout').catch(() => ({ success: true }));
      localStorage.removeItem('authToken');
      localStorage.removeItem('refreshToken');
      return response;
    } catch (error) {
      localStorage.removeItem('authToken');
      localStorage.removeItem('refreshToken');
      console.error('Logout API Error:', error);
      throw error;
    }
  }
};

// Users API
export const usersAPI = {
  getAll: async (page = 1, limit = 25, search = '') => {
    try {
      const response = await api.get('/users', {
        params: { page, limit, search }
      });
      return response.data;
    } catch (error) {
      console.error('Users API Error:', error);
      throw error;
    }
  },

  create: async (userData) => {
    try {
      const response = await api.post('/users', userData);
      return response;
    } catch (error) {
      console.error('Create User Error:', error);
      throw error;
    }
  }
};

// States and Cities API
export const statesAPI = {
  getAll: async () => {
    try {
      const response = await api.get('/states');
      return response.data;
    } catch (error) {
      console.error('States API Error:', error);
      return {
        success: false,
        message: error.message,
        data: []
      };
    }
  }
};

export const citiesAPI = {
  getByState: async (stateId) => {
    try {
      const response = await api.get('/cities', {
        params: { stateId }
      });
      return response.data;
    } catch (error) {
      console.error('Cities API Error:', error);
      return {
        success: false,
        message: error.message,
        data: []
      };
    }
  }
};

// Localities API
export const localitiesAPI = {
  getAll: async (page = 1, limit = 25, search = '') => {
    console.log('localitiesAPI.getAll called with:', { page, limit, search });
    try {
      const response = await api.get('/localities', {
        params: { page, limit, search }
      });
      console.log('localitiesAPI response:', response);
      return response.data;
    } catch (error) {
      console.error('Localities API Error:', error);
      throw error;
    }
  },

  create: async (localityData) => {
    try {
      const response = await api.post('/localities', localityData);
      return response;
    } catch (error) {
      console.error('Create Locality Error:', error);
      return {
        data: {},
        message: error.message
      };
    }
  },

  update: async (id, localityData) => {
    try {
      const response = await api.patch(`/localities/${id}`, localityData);
      return response;
    } catch (error) {
      console.error('Update Locality Error:', error);
      return {
        data: {},
        message: error.message
      };
    }
  },

  delete: async (id) => {
    try {
      const response = await api.delete(`/localities/${id}`);
      return response;
    } catch (error) {
      console.error('Delete Locality Error:', error);
      return {
        message: error.message
      };
    }
  }
};

// Banners API
export const bannersAPI = {
  getAll: async (page = 1, limit = 25, search = '') => {
    try {
      const response = await api.get('/banners', {
        params: { page, limit, search }
      });
      return response.data;
    } catch (error) {
      console.error('Banners API Error:', error);
      throw error;
    }
  },

  getById: async (id) => {
    try {
      const response = await api.get(`/banners/${id}`);
      return response.data;
    } catch (error) {
      console.error('Get Banner Error:', error);
      throw error;
    }
  },

  create: async (bannerData) => {
    try {
      const response = await api.post('/banners', bannerData);
      return response;
    } catch (error) {
      console.error('Create Banner Error:', error);
      throw error;
    }
  },

  update: async (id, bannerData) => {
    try {
      const response = await api.patch(`/banners/${id}`, bannerData);
      return response;
    } catch (error) {
      console.error('Update Banner Error:', error);
      throw error;
    }
  },

  delete: async (id) => {
    try {
      const response = await api.delete(`/banners/${id}`);
      return response;
    } catch (error) {
      console.error('Delete Banner Error:', error);
      throw error;
    }
  }
};
// Admin dashboard API (all admin-only). Each method returns the `data` payload
// of the standard { success, message, data, error } envelope. `config` lets
// callers pass an AbortController signal.
export const dashboardAPI = {
  // KPI counts: customers, partners, leads, locations, revenue, catalogue,
  // topCategories, topPincodes.
  getSummary: async (expiringDays = 7, config = {}) => {
    const response = await api.get('/admin/dashboard', {
      ...config,
      params: { expiringDays },
    });
    return response.data;
  },

  // { days, items: [{ date: 'DD-MM-YYYY', bookings, completed, cancelled,
  //   subscriptionRevenue, newCustomers }] }
  getTrends: async (days = 30, config = {}) => {
    const response = await api.get('/admin/dashboard/trends', {
      ...config,
      params: { days },
    });
    return response.data;
  },

  // Paginated { items, meta }
  getExpiringPartners: async ({ days = 7, page = 1, limit = 10 } = {}, config = {}) => {
    const response = await api.get('/admin/dashboard/partners/expiring', {
      ...config,
      params: { days, page, limit },
    });
    return response.data;
  },

  // Paginated { items, meta }
  getExpiredPartners: async ({ page = 1, limit = 10 } = {}, config = {}) => {
    const response = await api.get('/admin/dashboard/partners/expired', {
      ...config,
      params: { page, limit },
    });
    return response.data;
  },

  // Most recent bookings (the bookings list is ordered newest first).
  getRecentLeads: async ({ page = 1, limit = 10 } = {}, config = {}) => {
    const response = await api.get('/bookings', {
      ...config,
      params: { page, limit },
    });
    return response.data;
  },

  // Kept for the legacy useDashboardStats hook.
  getStats: async () => dashboardAPI.getSummary(),
};

// Categories API
export const categoriesAPI = {
  getAll: async (page = 1, limit = 25, search = '') => {
    try {
      const response = await api.get('/categories', {
        params: { page, limit, search }
      });
      return response.data;
    } catch (error) {
      console.error('Categories API Error:', error);
      // Temporary fallback for testing
      console.log('Using mock categories data for testing');
      const mockCategories = [
        { id: 1, name: 'Electronics', image: 'https://via.placeholder.com/150', status: 'active', created_at: '2024-01-15' },
        { id: 2, name: 'Furniture', image: 'https://via.placeholder.com/150', status: 'active', created_at: '2024-01-16' },
        { id: 3, name: 'Clothing', image: 'https://via.placeholder.com/150', status: 'inactive', created_at: '2024-01-17' }
      ];

      return {
        success: true,
        message: 'Categories fetched successfully (mock)',
        data: {
          items: mockCategories,
          meta: {
            totalItems: mockCategories.length,
            currentPage: page,
            totalPages: Math.ceil(mockCategories.length / limit),
            itemsPerPage: limit
          }
        }
      };
    }
  },

  create: async (categoryData) => {
    try {
      const formData = new FormData();

      // Add fields to FormData
      if (categoryData.categoryName) {
        formData.append('name', categoryData.categoryName);
      }

      if (categoryData.image) {
        formData.append('image', categoryData.image);
      }

      if (categoryData.status) {
        formData.append('status', categoryData.status);
      }

      const response = await api.post('/categories', formData, {
        headers: {
          'Content-Type': 'multipart/form-data',
        },
      });
      return response;
    } catch (error) {
      console.error('Create Category Error:', error);
      throw error;
    }
  },

  update: async (id, categoryData) => {
    try {
      const formData = new FormData();

      // Add fields to FormData
      if (categoryData.categoryName) {
        formData.append('name', categoryData.categoryName);
      }

      // Only append image if it's a new file (not old image path)
      if (categoryData.image && categoryData.image instanceof File) {
        formData.append('image', categoryData.image);
      }

      if (categoryData.status) {
        formData.append('status', categoryData.status);
      }

      const response = await api.patch(`/categories/${id}`, formData, {
        headers: {
          'Content-Type': 'multipart/form-data',
        },
      });
      return response;
    } catch (error) {
      console.error('Update Category Error:', error);
      throw error;
    }
  },

  delete: async (id) => {
    try {
      const response = await api.delete(`/categories/${id}`);
      return response;
    } catch (error) {
      console.error('Delete Category Error:', error);
      throw error;
    }
  }
};

// SubCategories API
export const subCategoriesAPI = {
  getAll: async (page = 1, limit = 25, search = '') => {
    try {
      const response = await api.get('/sub-categories', {
        params: { page, limit, search }
      });
      return response.data;
    } catch (error) {
      console.error('SubCategories API Error:', error);
      throw error;
    }
  },

  getByCategory: async (categoryId) => {
    try {
      const response = await api.get(`/sub-categories?categoryId=${categoryId}`);
      return response.data;
    } catch (error) {
      console.error('Get SubCategories by Category Error:', error);
      throw error;
    }
  },

  create: async (subCategoryData) => {
    try {
      const formData = new FormData();

      // Add fields to FormData
      if (subCategoryData.name) {
        formData.append('name', subCategoryData.name);
      }

      if (subCategoryData.categoryId) {
        formData.append('categoryId', subCategoryData.categoryId);
      }

      if (subCategoryData.image) {
        formData.append('image', subCategoryData.image);
      }

      if (subCategoryData.status) {
        formData.append('status', subCategoryData.status);
      }

      const response = await api.post('/sub-categories', formData, {
        headers: {
          'Content-Type': 'multipart/form-data',
        },
      });
      return response;
    } catch (error) {
      console.error('Create SubCategory Error:', error);
      throw error;
    }
  },

  update: async (id, subCategoryData) => {
    try {
      const formData = new FormData();

      // Add fields to FormData
      if (subCategoryData.name) {
        formData.append('name', subCategoryData.name);
      }

      if (subCategoryData.categoryId) {
        formData.append('categoryId', subCategoryData.categoryId);
      }

      // Only append image if it's a new file (not old image path)
      if (subCategoryData.image && subCategoryData.image instanceof File) {
        formData.append('image', subCategoryData.image);
      }

      if (subCategoryData.status) {
        formData.append('status', subCategoryData.status);
      }

      const response = await api.patch(`/sub-categories/${id}`, formData, {
        headers: {
          'Content-Type': 'multipart/form-data',
        },
      });
      return response;
    } catch (error) {
      console.error('Update SubCategory Error:', error);
      throw error;
    }
  },

  delete: async (id) => {
    try {
      const response = await api.delete(`/sub-categories/${id}`);
      return response;
    } catch (error) {
      console.error('Delete SubCategory Error:', error);
      throw error;
    }
  }
};

// Clients API
export const clientsAPI = {
  getAll: async (page = 1, limit = 25, search = '') => {
    try {
      const response = await api.get('/admin/users/', {
        params: { page, limit, search, role: 'customer' }
      });
      return response.data;
    } catch (error) {
      console.error('Clients API Error:', error);
      throw error;
    }
  },

  create: async (clientData) => {
    try {
      // Check if there's a file to upload
      const hasFile = clientData.avatar && clientData.avatar instanceof File;

      if (hasFile) {
        // Use FormData for file uploads
        const formData = new FormData();

        // Add fields to FormData with correct field names
        if (clientData.firstName) {
          formData.append('firstName', clientData.firstName);
        }

        if (clientData.lastName) {
          formData.append('lastName', clientData.lastName);
        }

        if (clientData.email) {
          formData.append('email', clientData.email);
        }

        if (clientData.phone) {
          formData.append('phone', clientData.phone);
        }

        formData.append('avatar', clientData.avatar);

        if (clientData.accountStatus) {
          formData.append('accountStatus', clientData.accountStatus);
        }

        const response = await api.post('/admin/users', formData, {
          headers: {
            'Content-Type': 'multipart/form-data',
          },
        });
        return response;
      } else {
        // Use JSON for regular creation without files
        const jsonData = {};

        if (clientData.firstName) {
          jsonData.firstName = clientData.firstName;
        }

        if (clientData.lastName) {
          jsonData.lastName = clientData.lastName;
        }

        if (clientData.email) {
          jsonData.email = clientData.email;
        }

        if (clientData.phone) {
          jsonData.phone = clientData.phone;
        }

        if (clientData.accountStatus) {
          jsonData.accountStatus = clientData.accountStatus;
        }

        const response = await api.post('/admin/users', jsonData, {
          headers: {
            'Content-Type': 'application/json',
          },
        });
        return response;
      }
    } catch (error) {
      console.error('Create Client Error:', error);
      throw error;
    }
  },

  update: async (id, clientData) => {
    try {
      // Check if there's a file to upload
      const hasFile = clientData.avatar && clientData.avatar instanceof File;

      if (hasFile) {
        // Use FormData for file uploads
        const formData = new FormData();

        // Add fields to FormData with correct field names
        if (clientData.firstName) {
          formData.append('firstName', clientData.firstName);
        }

        if (clientData.lastName) {
          formData.append('lastName', clientData.lastName);
        }

        if (clientData.email) {
          formData.append('email', clientData.email);
        }

        if (clientData.phone) {
          formData.append('phone', clientData.phone);
        }

        formData.append('avatar', clientData.avatar);

        if (clientData.accountStatus) {
          formData.append('accountStatus', clientData.accountStatus);
        }

        const response = await api.patch(`/admin/users/${id}`, formData, {
          headers: {
            'Content-Type': 'multipart/form-data',
          },
        });
        return response;
      } else {
        // Use JSON for regular updates without files
        const jsonData = {};

        if (clientData.firstName) {
          jsonData.firstName = clientData.firstName;
        }

        if (clientData.lastName) {
          jsonData.lastName = clientData.lastName;
        }

        if (clientData.email) {
          jsonData.email = clientData.email;
        }

        if (clientData.phone) {
          jsonData.phone = clientData.phone;
        }

        if (clientData.accountStatus) {
          jsonData.accountStatus = clientData.accountStatus;
        }

        const response = await api.patch(`/admin/users/${id}`, jsonData, {
          headers: {
            'Content-Type': 'application/json',
          },
        });
        return response;
      }
    } catch (error) {
      console.error('Update Client Error:', error);
      throw error;
    }
  },

  delete: async (id) => {
    try {
      const response = await api.delete(`/admin/users/${id}`);
      return response;
    } catch (error) {
      console.error('Delete Client Error:', error);
      throw error;
    }
  }
};

// Partners API
export const partnersAPI = {
  getAll: async (page = 1, limit = 25, search = '', subscriptionStatus = '') => {
    try {
      const params = { page, limit, search, role: 'partner' };
      if (subscriptionStatus && subscriptionStatus !== 'all') {
        params.subscriptionStatus = subscriptionStatus;
      }
      const response = await api.get('/admin/users', { params });
      return response.data;
    } catch (error) {
      console.error('Partners API Error:', error);
      throw error;
    }
  },

  create: async (partnerData) => {
    try {
      const response = await api.post('/admin/users', partnerData);
      return response;
    } catch (error) {
      console.error('Create Partner Error:', error);
      throw error;
    }
  },

  update: async (id, partnerData) => {
    try {
      const response = await api.patch(`/admin/users/${id}`, partnerData);
      return response;
    } catch (error) {
      console.error('Update Partner Error:', error);
      throw error;
    }
  },

  delete: async (id) => {
    try {
      const response = await api.delete(`/admin/users/${id}`);
      return response;
    } catch (error) {
      console.error('Delete Partner Error:', error);
      throw error;
    }
  }
};

// Services API
export const servicesAPI = {
  getAll: async (page = 1, limit, search = '', subCategoryId = '') => {
    try {
      const response = await api.get('/services', {
        params: { page, limit, search, subCategoryId }
      });
      return response.data;
    } catch (error) {
      console.error('Services API Error:', error);
      throw error;
    }
  },

  getById: async (id) => {
    try {
      const response = await api.get(`/services/${id}`);
      return response.data;
    } catch (error) {
      console.error('Get Service Error:', error);
      throw error;
    }
  },

  getBySubCategory: async (subCategoryId) => {
    try {
      const response = await api.get(`/services/sub-category/${subCategoryId}`);
      return response.data;
    } catch (error) {
      console.error('Get Services by SubCategory Error:', error);
      throw error;
    }
  },

  create: async (serviceData) => {
    try {
      const formData = new FormData();

      // Match backend controller field names exactly
      if (serviceData.service_name) {
        formData.append('serviceName', serviceData.service_name);
      }

      if (serviceData.price) {
        formData.append('price', serviceData.price);
      }

      if (serviceData.sale_price) {
        formData.append('salePrice', serviceData.sale_price);
      }

      if (serviceData.category_id) {
        formData.append('categoryId', serviceData.category_id);
      }

      if (serviceData.sub_category_id) {
        formData.append('subCategoryId', serviceData.sub_category_id);
      }

      if (serviceData.status) {
        formData.append('status', serviceData.status);
      }

      if (serviceData.service_details) {
        formData.append('serviceDescription', serviceData.service_details);
      }

      if (serviceData.service_included) {
        formData.append('serviceIncluded', serviceData.service_included);
      }

      if (serviceData.service_excluded) {
        formData.append('serviceExcluded', serviceData.service_excluded);
      }

      // Add image if selected
      if (serviceData.image) {
        formData.append('serviceImage', serviceData.image);
      }

      const response = await api.post('/services', formData, {
        headers: {
          'Content-Type': 'multipart/form-data',
        },
      });
      return response;
    } catch (error) {
      console.error('Create Service Error:', error);
      throw error;
    }
  },

  update: async (id, serviceData) => {
    try {
      const formData = new FormData();

      // Match backend controller field names exactly
      if (serviceData.service_name) {
        formData.append('serviceName', serviceData.service_name);
      }

      if (serviceData.price) {
        formData.append('price', serviceData.price);
      }

      if (serviceData.sale_price) {
        formData.append('salePrice', serviceData.sale_price);
      }

      if (serviceData.category_id) {
        formData.append('categoryId', serviceData.category_id);
      }

      if (serviceData.sub_category_id) {
        formData.append('subCategoryId', serviceData.sub_category_id);
      }

      if (serviceData.status) {
        formData.append('status', serviceData.status);
      }

      if (serviceData.service_details) {
        formData.append('serviceDescription', serviceData.service_details);
      }

      if (serviceData.service_included) {
        formData.append('serviceIncluded', serviceData.service_included);
      }

      if (serviceData.service_excluded) {
        formData.append('serviceExcluded', serviceData.service_excluded);
      }

      // Only append image if it's a new file (not old image path)
      if (serviceData.image && serviceData.image instanceof File) {
        formData.append('serviceImage', serviceData.image);
      }

      const response = await api.patch(`/services/${id}`, formData, {
        headers: {
          'Content-Type': 'multipart/form-data',
        },
      });
      return response;
    } catch (error) {
      console.error('Update Service Error:', error);
      throw error;
    }
  },

  delete: async (id) => {
    try {
      const response = await api.delete(`/services/${id}`);
      return response;
    } catch (error) {
      console.error('Delete Service Error:', error);
      throw error;
    }
  }
};

// Packages API
export const packagesAPI = {
  getAll: async (page = 1, limit = 25, search = '') => {
    try {
      const response = await api.get('/packages', {
        params: { page, limit, search }
      });
      return response.data;
    } catch (error) {
      console.error('Packages API Error:', error);
      throw error;
    }
  },

  create: async (packageData) => {
    try {
      const response = await api.post('/packages', packageData, {
        headers: {
          'Content-Type': 'application/json',
        },
      });
      return response;
    } catch (error) {
      console.error('Create Package Error:', error);
      throw error;
    }
  },

  update: async (id, packageData) => {
    try {
      const response = await api.patch(`/packages/${id}`, packageData, {
        headers: {
          'Content-Type': 'application/json',
        },
      });
      return response;
    } catch (error) {
      console.error('Update Package Error:', error);
      throw error;
    }
  },

  delete: async (id) => {
    try {
      const response = await api.delete(`/packages/${id}`);
      return response;
    } catch (error) {
      console.error('Delete Package Error:', error);
      throw error;
    }
  }
};

// Partner Subscriptions API
export const partnerSubscriptionsAPI = {
  getAll: async (page = 1, limit = 25, search = '', status = 'active') => {
    try {
      const response = await api.get('/admin/partner-subscriptions', {
        params: { page, limit, search, status }
      });
      return response.data;
    } catch (error) {
      console.error('Partner Subscriptions API Error:', error);
      throw error;
    }
  },

  getExpired: async (page = 1, limit = 25, search = '') => {
    try {
      const response = await api.get('/admin/partner-subscriptions/expired', {
        params: { page, limit, search }
      });
      return response.data;
    } catch (error) {
      console.error('Expired Partner Subscriptions API Error:', error);
      throw error;
    }
  }
};

// Bookings API (Leads)
export const bookingsAPI = {
  getAll: async (page = 1, limit = 25, search = '', filters = {}) => {
    try {
      const response = await api.get('/bookings', {
        params: { page, limit, search, ...filters }
      });
      return response.data;
    } catch (error) {
      console.error('Bookings API Error:', error);
      throw error;
    }
  },

  getById: async (id) => {
    try {
      const response = await api.get(`/bookings/${id}`);
      return response.data;
    } catch (error) {
      console.error('Get Booking Error:', error);
      throw error;
    }
  },

  updateStatus: async (id, payload) => {
    try {
      const response = await api.patch(`/bookings/${id}`, payload);
      return response;
    } catch (error) {
      console.error('Update Booking Status Error:', error);
      throw error;
    }
  },

  getEligiblePartners: async (id) => {
    try {
      const response = await api.get(`/bookings/${id}/eligible-partners`);
      return response.data;
    } catch (error) {
      console.error('Get Eligible Partners Error:', error);
      throw error;
    }
  },

  reassignPartner: async (id, payload) => {
    try {
      const response = await api.post(`/bookings/${id}/reassign`, payload);
      return response;
    } catch (error) {
      console.error('Reassign Partner Error:', error);
      throw error;
    }
  }
};

// Partner Stepper APIs
export const partnerStepperAPI = {
  // Address API
  createAddress: async (userId, addressData) => {
    try {
      const response = await api.post(`/admin/users/${userId}/addresses`, addressData);
      return response.data;
    } catch (error) {
      console.error('Create Address Error:', error);
      throw error;
    }
  },

  getAddresses: async (userId) => {
    try {
      const response = await api.get(`/admin/users/${userId}/addresses`);
      return response.data;
    } catch (error) {
      console.error('Get Addresses Error:', error);
      throw error;
    }
  },

  deleteAddress: async (userId, addressId) => {
    try {
      const response = await api.delete(`/admin/users/${userId}/addresses/${addressId}`);
      return response.data;
    } catch (error) {
      console.error('Delete Address Error:', error);
      throw error;
    }
  },

  updateAddress: async (userId, addressId, addressData) => {
    try {
      const response = await api.patch(`/admin/users/${userId}/addresses/${addressId}`, addressData);
      return response.data;
    } catch (error) {
      console.error('Update Address Error:', error);
      throw error;
    }
  },

  // Service Locations (Pincode Mapping) API
  createServiceLocations: async (partnerId, pincodes) => {
    try {
      const response = await api.post(`/admin/partners/${partnerId}/service-locations`, { pincodes });
      return response.data;
    } catch (error) {
      console.error('Create Service Locations Error:', error);
      throw error;
    }
  },

  getServiceLocations: async (partnerId) => {
    try {
      const response = await api.get(`/admin/partners/${partnerId}/service-locations`);
      return response.data;
    } catch (error) {
      console.error('Get Service Locations Error:', error);
      throw error;
    }
  },

  updateServiceLocation: async (partnerId, locationId, pincode) => {
    try {
      const response = await api.patch(`/admin/partners/${partnerId}/service-locations/${locationId}`, { pincode });
      return response.data;
    } catch (error) {
      console.error('Update Service Location Error:', error);
      throw error;
    }
  },

  deleteServiceLocation: async (partnerId, locationId, pincode) => {
    try {
      const response = await api.delete(`/admin/partners/${partnerId}/service-locations/${locationId}`, { data: { pincode } });
      return response.data;
    } catch (error) {
      console.error('Delete Service Location Error:', error);
      throw error;
    }
  },

  // Bank Details API
  createBankDetail: async (userId, formData) => {
    try {
      const response = await api.post(`/admin/users/${userId}/bank-detail`, formData, {
        headers: {
          'Content-Type': 'multipart/form-data'
        }
      });
      return response.data;
    } catch (error) {
      console.error('Create Bank Detail Error:', error);
      throw error;
    }
  },

  getBankDetail: async (userId) => {
    try {
      const response = await api.get(`/admin/users/${userId}/bank-detail`);
      return response.data;
    } catch (error) {
      console.error('Get Bank Detail Error:', error);
      throw error;
    }
  },

  updateBankDetail: async (userId, bankDetailId, formData) => {
    try {
      const response = await api.patch(`/admin/users/${userId}/bank-detail/${bankDetailId}`, formData, {
        headers: {
          'Content-Type': 'multipart/form-data'
        }
      });
      return response.data;
    } catch (error) {
      console.error('Update Bank Detail Error:', error);
      throw error;
    }
  },

  updateUser: async (userId, formData) => {
    try {
      const response = await api.patch(`/admin/users/${userId}`, formData, {
        headers: {
          'Content-Type': 'multipart/form-data'
        }
      });
      return response.data;
    } catch (error) {
      console.error('Update User Error:', error);
      throw error;
    }
  },

  uploadDocuments: async (userId, formData) => {
    try {
      // Check if this is an update (has document IDs) or create (no document IDs)
      const isUpdate = formData.has('aadharDocumentId') || 
                      formData.has('aadharBackId') || 
                      formData.has('panDocumentId');
      
      const method = isUpdate ? 'patch' : 'post';
      const response = await api[method](`/admin/users/${userId}/documents`, formData, {
        headers: {
          'Content-Type': 'multipart/form-data'
        }
      });
      return response.data;
    } catch (error) {
      console.error('Upload Documents Error:', error);
      throw error;
    }
  },

  getDocuments: async (userId) => {
    try {
      const response = await api.get(`/admin/users/${userId}/documents/`);
      return response.data;
    } catch (error) {
      console.error('Get Documents Error:', error);
      throw error;
    }
  }
};

// Payment API
export const paymentAPI = {
  create: async (bookingId) => {
    try {
      const response = await api.post('/payments/create', { bookingId });
      return response.data;
    } catch (error) {
      console.error('Create Payment Session Error:', error);
      throw error;
    }
  },

  verify: async (orderId) => {
    try {
      const response = await api.get(`/payments/verify/${orderId}`);
      return response.data;
    } catch (error) {
      console.error('Verify Payment Error:', error);
      throw error;
    }
  },

  getStatus: async (bookingId) => {
    try {
      const response = await api.get(`/payments/booking/${bookingId}`);
      return response.data;
    } catch (error) {
      console.error('Get Payment Status Error:', error);
      throw error;
    }
  },

  refund: async (bookingId, reason = 'Refunded by admin') => {
    try {
      const response = await api.post(`/payments/refund/${bookingId}`, { reason });
      return response.data;
    } catch (error) {
      console.error('Refund Payment Error:', error);
      throw error;
    }
  },

  getCashfreeSettings: async () => {
    try {
      const response = await api.get('/settings/cashfree');
      return response.data;
    } catch (error) {
      console.error('Get Cashfree Settings Error:', error);
      throw error;
    }
  },

  setCashfreeServerMode: async (mode) => {
    try {
      const response = await api.patch('/settings/key/server', { value: mode });
      return response.data;
    } catch (error) {
      console.error('Set Cashfree Server Mode Error:', error);
      throw error;
    }
  }
};


// Settings API
export const settingsAPI = {
  getAll: async () => {
    const response = await api.get('/settings/all');
    return response.data;
  },

  getCategories: async () => {
    const response = await api.get('/settings/categories');
    return response.data;
  },

  getCategory: async (category) => {
    const response = await api.get(`/settings/${category}`);
    return response.data;
  },

  updateCategory: async (category, payload) => {
    const response = await api.patch(`/settings/${category}`, payload);
    return response.data;
  },

  updateKey: async (key, value) => {
    const response = await api.patch(`/settings/key/${key}`, { value });
    return response.data;
  },
};

// RBAC & Admin Permissions API
export const rbacAPI = {
  getMyPermissions: async () => {
    const response = await api.get('/admin/rbac/my-permissions');
    return response.data?.data || response.data;
  },

  getPermissionsCatalog: async () => {
    const response = await api.get('/admin/rbac/permissions');
    return response.data?.data || response.data;
  },

  getAdmins: async () => {
    const response = await api.get('/admin/rbac/admins');
    return response.data?.data || response.data;
  },

  createAdmin: async (payload) => {
    const response = await api.post('/admin/rbac/admins', payload);
    return response.data?.data || response.data;
  },

  updateAdmin: async (userId, payload) => {
    const response = await api.patch(`/admin/rbac/admins/${userId}`, payload);
    return response.data?.data || response.data;
  },

  updateAdminPermissions: async (userId, permissions) => {
    const response = await api.put(`/admin/rbac/admins/${userId}/permissions`, { permissions });
    return response.data?.data || response.data;
  },

  deleteAdmin: async (userId) => {
    const response = await api.delete(`/admin/rbac/admins/${userId}`);
    return response.data?.data || response.data;
  },
};

// APK Builds (Upload & Tester Download) API
export const apkBuildsAPI = {
  getAll: async (appType = '') => {
    const response = await api.get('/admin/apk-builds', {
      params: appType ? { appType } : {},
    });
    return response.data?.data || response.data;
  },

  upload: async (formData, onUploadProgress) => {
    const response = await api.post('/admin/apk-builds', formData, {
      timeout: 300000, // 5 minutes for large APK uploads
      onUploadProgress,
    });
    return response.data?.data || response.data;
  },

  delete: async (id) => {
    const response = await api.delete(`/admin/apk-builds/${id}`);
    return response.data?.data || response.data;
  },
};

// WhatsApp + AI Booking Assistant API
export const whatsappAPI = {
  getConfig: async () => {
    const response = await api.get('/whatsapp/config');
    return response.data?.data || response.data;
  },

  updateConfig: async (payload) => {
    const response = await api.put('/whatsapp/config', payload);
    return response.data?.data || response.data;
  },

  toggleJourney: async (isEnabled) => {
    const response = await api.patch('/whatsapp/toggle', { isEnabled });
    return response.data?.data || response.data;
  },

  listSessions: async (search = '') => {
    const response = await api.get('/whatsapp/sessions', {
      params: search ? { search } : {},
    });
    return response.data?.data || response.data;
  },

  getSessionMessages: async (waId) => {
    const response = await api.get(`/whatsapp/sessions/${waId}/messages`);
    return response.data?.data || response.data;
  },

  clearSession: async (waId) => {
    const response = await api.delete(`/whatsapp/sessions/${waId}/messages`);
    return response.data;
  },

  simulateMessage: async (payload) => {
    const response = await api.post('/whatsapp/simulate', payload);
    return response.data?.data || response.data;
  },
};

// Bill Receipt & Email Service (AWS SES / SMTP) API
export const receiptAPI = {
  getReceipt: async (bookingId) => {
    const response = await api.get(`/bookings/${bookingId}/receipt`);
    return response.data?.data || response.data;
  },

  getPreviewUrl: (bookingId) => {
    const token = localStorage.getItem('authToken') || '';
    const base = (apiClient?.defaults?.baseURL || 'https://dev-api.okjii.com/api/v1').replace(
      /\/+$/,
      '',
    );
    return `${base}/bookings/${bookingId}/receipt/preview?token=${encodeURIComponent(token)}`;
  },

  getDownloadUrl: (bookingId) => {
    const token = localStorage.getItem('authToken') || '';
    const base = (apiClient?.defaults?.baseURL || 'https://dev-api.okjii.com/api/v1').replace(
      /\/+$/,
      '',
    );
    return `${base}/bookings/${bookingId}/receipt/download?token=${encodeURIComponent(token)}`;
  },

  sendReceiptEmail: async (bookingId, email = '') => {
    const response = await api.post(
      `/bookings/${bookingId}/receipt/send-email`,
      email ? { email } : {},
    );
    return response.data;
  },

  getEmailConfig: async () => {
    const response = await api.get('/bookings/email-config');
    return response.data?.data || response.data;
  },

  updateEmailConfig: async (payload) => {
    const response = await api.put('/bookings/email-config', payload);
    return response.data?.data || response.data;
  },

  toggleEmailConfig: async (payload) => {
    const response = await api.patch('/bookings/email-config/toggle', payload);
    return response.data?.data || response.data;
  },

  sendTestEmail: async (email) => {
    const response = await api.post('/bookings/email-config/test', { email });
    return response.data;
  },
};




