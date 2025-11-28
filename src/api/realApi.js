import axios from 'axios';

// Use the correct API URL - make sure this matches your backend
const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api/v1';

// Only log in development
if (import.meta.env.DEV) {
  console.log('🔗 API URL:', API_URL);
}

// Create axios instance with better error handling
const api = axios.create({
  baseURL: API_URL,
  timeout: 10000,
  withCredentials: false,
});

// Request interceptor
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('token');
    
    if (token) {
      if (token.startsWith('demo-')) {
        config.headers.Authorization = token;
      } else {
        config.headers.Authorization = `Bearer ${token}`;
      }
    }
    
    config.headers['Content-Type'] = 'application/json';
    return config;
  },
  (error) => {
    console.error('❌ Request interceptor error:', error);
    return Promise.reject(error);
  }
);

// FIXED Response interceptor - handle different response structures
api.interceptors.response.use(
  (response) => {
    // Handle different API response structures
    const responseData = response.data;
    
    // If the response already has a success field (our custom format)
    if (responseData && typeof responseData.success !== 'undefined') {
      return responseData;
    }
    
    // If it's a standard REST response with data field
    if (responseData && responseData.data !== undefined) {
      return {
        success: true,
        data: responseData.data,
        message: responseData.message,
        status: response.status
      };
    }
    
    // If it's a direct array or object response
    return {
      success: true,
      data: responseData,
      status: response.status
    };
  },
  (error) => {
    // Enhanced error handling
    const errorDetails = {
      url: error.config?.url,
      status: error.response?.status,
      message: error.message,
      code: error.code
    };

    console.error('❌ API Response error:', errorDetails);

    // Network errors
    if (!error.response) {
      const networkError = {
        success: false,
        message: 'Cannot connect to server. Please check if backend is running.',
        code: 'NETWORK_ERROR',
        details: `Failed to connect to ${API_URL}`
      };
      return Promise.reject(networkError);
    }

    // HTTP errors - extract message from different response structures
    const errorResponse = error.response.data;
    let errorMessage = 'Request failed';
    
    if (typeof errorResponse === 'string') {
      errorMessage = errorResponse;
    } else if (errorResponse?.message) {
      errorMessage = errorResponse.message;
    } else if (errorResponse?.error) {
      errorMessage = errorResponse.error;
    }

    const httpError = {
      success: false,
      message: errorMessage,
      code: `HTTP_${error.response.status}`,
      status: error.response.status,
      data: errorResponse
    };

    return Promise.reject(httpError);
  }
);

// Helper function to extract data from different response structures
const extractData = (response) => {
  if (!response || !response.success) {
    return null;
  }
  
  const data = response.data;
  
  // Handle different data structures
  if (Array.isArray(data)) {
    return data;
  }
  
  if (data && typeof data === 'object') {
    // Common patterns in REST APIs
    if (data.data !== undefined) {
      return data.data;
    }
    if (data.items !== undefined) {
      return data.items;
    }
    if (data.results !== undefined) {
      return data.results;
    }
    if (data.users !== undefined) {
      return data.users;
    }
    if (data.products !== undefined) {
      return data.products;
    }
    if (data.orders !== undefined) {
      return data.orders;
    }
    if (data.customers !== undefined) {
      return data.customers;
    }
    if (data.tables !== undefined) {
      return data.tables;
    }
    if (data.expenses !== undefined) {
      return data.expenses;
    }
    if (data.settings !== undefined) {
      return data.settings;
    }
    if (data.purchases !== undefined) {
      return data.purchases;
    }
    if (data.purchaseOrders !== undefined) {
      return data.purchaseOrders;
    }
    if (data.suppliers !== undefined) {
      return data.suppliers;
    }
  }
  
  return data;
};

// Dashboard API endpoints
export const dashboardAPI = {
  getStats: () => api.get('/dashboard/stats'),
  getRevenueData: (period = 'week') => api.get(`/dashboard/revenue?period=${period}`),
  getTopProducts: (limit = 5, period = 'month') => api.get(`/dashboard/top-products?limit=${limit}&period=${period}`),
  getRecentActivity: (limit = 10) => api.get(`/dashboard/recent-activity?limit=${limit}`)
};

// Real API endpoints with enhanced error handling
export const realApi = {
  // Helper function for consistent data extraction
  extractData,
  
  // Auth
  login: (email, password) => api.post('/auth/login', { email, password }),
  register: (userData) => api.post('/auth/register', userData),
  getMe: () => api.get('/auth/me'),
  logout: () => api.post('/auth/logout'),
  getDemoAccounts: () => api.get('/auth/demo-accounts'),
  checkEmail: (email) => api.get('/auth/check-email', { params: { email } }),

  // Dashboard
  ...dashboardAPI,

  // Settings - ADDED SETTINGS ENDPOINTS
  getSettings: () => api.get('/settings'),
  updateSettings: (settingsData) => api.put('/settings', settingsData),
  getSettingsByKey: (key) => api.get(`/settings/${key}`),
  updateSettingsByKey: (key, value) => api.patch(`/settings/${key}`, { value }),

  // Orders
  getOrders: (params = {}) => api.get('/orders', { params }),
  getOrder: (id) => api.get(`/orders/${id}`),
  createOrder: (orderData) => api.post('/orders', orderData),
  updateOrderStatus: (id, statusData) => api.put(`/orders/${id}/status`, statusData),
  processPayment: (id, paymentData) => api.post(`/orders/${id}/payment`, paymentData),
  getOrderStats: (period = 'today') => api.get(`/orders/stats?period=${period}`),

  // Products
  getProducts: (params = {}) => api.get('/products', { params }),
  getProduct: (id) => api.get(`/products/${id}`),
  createProduct: (productData) => api.post('/products', productData),
  updateProduct: (id, productData) => api.put(`/products/${id}`, productData),
  deleteProduct: (id) => api.delete(`/products/${id}`),
  updateStock: (id, stockData) => api.patch(`/products/${id}/stock`, stockData),
  getCategories: () => api.get('/products/categories'),
  getLowStockProducts: () => api.get('/products/low-stock'),

  // Customers
  getCustomers: (params = {}) => api.get('/customers', { params }),
  getCustomer: (id) => api.get(`/customers/${id}`),
  createCustomer: (customerData) => api.post('/customers', customerData),
  updateCustomer: (id, customerData) => api.put(`/customers/${id}`, customerData),
  deleteCustomer: (id) => api.delete(`/customers/${id}`),
  searchCustomers: (query) => api.get('/customers/search', { params: { query } }),

  // NEW: Customer Ledger Endpoints
  getCustomerLedger: (customerId) => api.get(`/customers/${customerId}/ledger`),
  addLedgerTransaction: (transactionData) => api.post('/customers/ledger/transaction', transactionData),

  // Tables
  getTables: (params = {}) => api.get('/tables', { params }),
  getTable: (id) => api.get(`/tables/${id}`),
  createTable: (tableData) => api.post('/tables', tableData),
  updateTable: (id, tableData) => api.put(`/tables/${id}`, tableData),
  updateTableStatus: (id, statusData) => api.patch(`/tables/${id}/status`, statusData),
  deleteTable: (id) => api.delete(`/tables/${id}`),
  getAvailableTables: () => api.get('/tables/available'),

  // Expenses
  getExpenses: (params = {}) => api.get('/expenses', { params }),
  getExpense: (id) => api.get(`/expenses/${id}`),
  createExpense: (expenseData) => api.post('/expenses', expenseData),
  updateExpense: (id, expenseData) => api.put(`/expenses/${id}`, expenseData),
  deleteExpense: (id) => api.delete(`/expenses/${id}`),

  // Users
  getUsers: () => api.get('/users'),
  getUser: (id) => api.get(`/users/${id}`),
  createUser: (userData) => api.post('/users', userData),
  updateUser: (id, userData) => api.put(`/users/${id}`, userData),
  deleteUser: (id) => api.delete(`/users/${id}`),
  toggleUserStatus: (id) => api.patch(`/users/${id}/status`),

  // ADD PURCHASE ENDPOINTS
  // Purchases
  createPurchase: (data) => api.post('/purchases', data),
  getPurchases: (params = {}) => api.get('/purchases', { params }),
  getDailyPurchases: (date) => api.get('/purchases/daily', { params: { date } }),

  // Purchase Orders
  createPurchaseOrder: (data) => api.post('/purchase-orders', data),
  getPurchaseOrders: (params = {}) => api.get('/purchase-orders', { params }),
  approvePurchaseOrder: (id) => api.put(`/purchase-orders/${id}/approve`),

  // Suppliers
  createSupplier: (data) => api.post('/suppliers', data),
  getSuppliers: (params = {}) => api.get('/suppliers', { params })
};

// Enhanced Demo API with better structure - ADDED PURCHASE DEMO DATA
export const demoLocalAPI = {
  // Simulate API delay
  simulateDelay: () => new Promise(resolve => setTimeout(resolve, 500)),
  
  // Demo settings functions
  getDemoSettings: async () => {
    await demoLocalAPI.simulateDelay();
    // Try to load from localStorage first for persistence
    const savedSettings = localStorage.getItem('demoRestaurantSettings');
    if (savedSettings) {
      return {
        success: true,
        data: JSON.parse(savedSettings)
      };
    }
    
    // Default demo settings
    const defaultSettings = {
      restaurantName: 'TASTY RESTAURANT',
      address: '123 Main Street, Food City',
      phone: '(555) 123-4567',
      email: 'info@tastyrestaurant.com',
      website: 'www.tastyrestaurant.com',
      taxId: 'TAX-123456789',
      defaultTaxRate: 10,
      serviceCharge: 5,
      currency: 'USD',
      receiptHeader: 'TASTY RESTAURANT',
      receiptFooter: 'Thank you for dining with us!',
      receiptSize: '58mm',
      businessHours: {
        monday: { open: '09:00', close: '22:00', closed: false },
        tuesday: { open: '09:00', close: '22:00', closed: false },
        wednesday: { open: '09:00', close: '22:00', closed: false },
        thursday: { open: '09:00', close: '22:00', closed: false },
        friday: { open: '09:00', close: '23:00', closed: false },
        saturday: { open: '10:00', close: '23:00', closed: false },
        sunday: { open: '10:00', close: '21:00', closed: false }
      },
      autoBackup: true,
      lowStockAlert: true,
      orderNotifications: true,
      printReceipt: true,
      language: 'en',
      timezone: 'UTC-5'
    };
    
    return {
      success: true,
      data: defaultSettings
    };
  },
  
  updateDemoSettings: async (settingsData) => {
    await demoLocalAPI.simulateDelay();
    // Save to localStorage for persistence in demo mode
    localStorage.setItem('demoRestaurantSettings', JSON.stringify(settingsData));
    return {
      success: true,
      message: 'Demo settings updated successfully',
      data: settingsData
    };
  },
  
  getDemoProducts: async () => {
    await demoLocalAPI.simulateDelay();
    return {
      success: true,
      data: [
        { 
          _id: '1', 
          name: 'Pizza Margherita', 
          price: 12.99, 
          category: 'Main Course', 
          stock: 45,
          isAvailable: true,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString()
        },
        { 
          _id: '2', 
          name: 'Chicken Burger', 
          price: 8.99, 
          category: 'Main Course', 
          stock: 32,
          isAvailable: true,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString()
        },
        { 
          _id: '3', 
          name: 'Caesar Salad', 
          price: 6.99, 
          category: 'Salads', 
          stock: 28,
          isAvailable: true,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString()
        },
        { 
          _id: '4', 
          name: 'French Fries', 
          price: 4.99, 
          category: 'Sides', 
          stock: 50,
          isAvailable: true,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString()
        },
        { 
          _id: '5', 
          name: 'Coca Cola', 
          price: 2.99, 
          category: 'Beverages', 
          stock: 100,
          isAvailable: true,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString()
        },
        { 
          _id: '6', 
          name: 'Chocolate Cake', 
          price: 5.99, 
          category: 'Desserts', 
          stock: 20,
          isAvailable: true,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString()
        }
      ]
    };
  },
  
  getDemoCategories: async () => {
    await demoLocalAPI.simulateDelay();
    return {
      success: true,
      data: ['Main Course', 'Salads', 'Sides', 'Beverages', 'Desserts']
    };
  },
  
  getDemoTables: async () => {
    await demoLocalAPI.simulateDelay();
    return {
      success: true,
      data: [
        { 
          _id: '1', 
          number: 'T01', 
          capacity: 4, 
          status: 'available',
          location: 'indoor',
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString()
        },
        { 
          _id: '2', 
          number: 'T02', 
          capacity: 2, 
          status: 'occupied',
          location: 'indoor',
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString()
        },
        { 
          _id: '3', 
          number: 'T03', 
          capacity: 6, 
          status: 'available',
          location: 'outdoor',
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString()
        },
        { 
          _id: '4', 
          number: 'T04', 
          capacity: 4, 
          status: 'available',
          location: 'indoor',
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString()
        }
      ]
    };
  },
  
  createDemoOrder: async (orderData) => {
    await demoLocalAPI.simulateDelay();
    const orderId = 'demo-order-' + Date.now();
    const orderNumber = 'ORD-DEMO-' + Date.now().toString().slice(-6);
    const createdAt = new Date().toISOString();
    const finalTotal = orderData.items.reduce((total, item) => total + (item.price * item.quantity), 0);
    
    return {
      success: true,
      message: 'Demo order created successfully',
      data: {
        ...orderData,
        _id: orderId,
        orderNumber: orderNumber,
        status: 'pending',
        createdAt: createdAt,
        updatedAt: createdAt,
        finalTotal: finalTotal,
        orderDate: createdAt
      }
    };
  },
  
  getDemoCustomers: async () => {
    await demoLocalAPI.simulateDelay();
    return {
      success: true,
      data: [
        {
          _id: '1',
          name: 'John Doe',
          phone: '+1234567890',
          email: 'john@example.com',
          loyaltyPoints: 150,
          totalOrders: 12,
          totalSpent: 450.75,
          balance: -45.50,
          totalDebit: 245.50,
          totalCredit: 200.00,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
          lastOrder: new Date(Date.now() - 86400000).toISOString()
        },
        {
          _id: '2', 
          name: 'Jane Smith',
          phone: '+0987654321',
          email: 'jane@example.com',
          loyaltyPoints: 75,
          totalOrders: 8,
          totalSpent: 285.50,
          balance: 32.75,
          totalDebit: 150.25,
          totalCredit: 183.00,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
          lastOrder: new Date(Date.now() - 172800000).toISOString()
        },
        {
          _id: '3',
          name: 'Mike Johnson',
          phone: '+1122334455',
          email: 'mike@example.com',
          loyaltyPoints: 200,
          totalOrders: 15,
          totalSpent: 625.25,
          balance: -125.80,
          totalDebit: 375.80,
          totalCredit: 250.00,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
          lastOrder: new Date().toISOString()
        }
      ]
    };
  },
  
  getDemoOrders: async () => {
    await demoLocalAPI.simulateDelay();
    return {
      success: true,
      data: {
        orders: [
          {
            _id: '1',
            orderNumber: 'ORD-001',
            status: 'completed',
            customerName: 'John Doe',
            finalTotal: 45.50,
            createdAt: new Date(Date.now() - 3600000).toISOString(),
            items: [
              { product: { name: 'Pizza Margherita' }, quantity: 1, price: 12.99 },
              { product: { name: 'Coca Cola' }, quantity: 2, price: 2.99 }
            ]
          },
          {
            _id: '2',
            orderNumber: 'ORD-002', 
            status: 'preparing',
            customerName: 'Jane Smith',
            finalTotal: 32.75,
            createdAt: new Date(Date.now() - 1800000).toISOString(),
            items: [
              { product: { name: 'Chicken Burger' }, quantity: 1, price: 8.99 },
              { product: { name: 'French Fries' }, quantity: 1, price: 4.99 }
            ]
          }
        ],
        pagination: {
          currentPage: 1,
          totalPages: 1,
          totalItems: 2
        }
      }
    };
  },

  // ADD PURCHASE DEMO ENDPOINTS
  getDemoPurchases: async () => {
    await demoLocalAPI.simulateDelay();
    return {
      success: true,
      data: {
        purchases: [
          {
            _id: '1',
            supplier: { name: 'Fresh Foods Ltd' },
            grandTotal: 450.75,
            status: 'submitted',
            paymentMethod: 'cash',
            createdAt: new Date().toISOString(),
            items: [
              { product: { name: 'Tomatoes' }, qty: 50, unitCost: 2.50, total: 125.00 },
              { product: { name: 'Potatoes' }, qty: 100, unitCost: 1.25, total: 125.00 },
              { product: { name: 'Onions' }, qty: 30, unitCost: 3.50, total: 105.00 },
              { product: { name: 'Garlic' }, qty: 20, unitCost: 4.75, total: 95.75 }
            ]
          },
          {
            _id: '2',
            supplier: { name: 'Beverage Distributors' },
            grandTotal: 325.50,
            status: 'paid',
            paymentMethod: 'bank',
            createdAt: new Date(Date.now() - 86400000).toISOString(),
            items: [
              { product: { name: 'Coca Cola' }, qty: 200, unitCost: 1.25, total: 250.00 },
              { product: { name: 'Orange Juice' }, qty: 50, unitCost: 1.51, total: 75.50 }
            ]
          }
        ],
        pagination: {
          currentPage: 1,
          totalPages: 1,
          totalItems: 2
        }
      }
    };
  },

  createDemoPurchase: async (purchaseData) => {
    await demoLocalAPI.simulateDelay();
    const purchaseId = 'demo-purchase-' + Date.now();
    const createdAt = new Date().toISOString();
    
    return {
      success: true,
      message: 'Demo purchase created successfully',
      data: {
        ...purchaseData,
        _id: purchaseId,
        status: 'submitted',
        createdAt: createdAt,
        updatedAt: createdAt
      }
    };
  },

  getDemoSuppliers: async () => {
    await demoLocalAPI.simulateDelay();
    return {
      success: true,
      data: {
        suppliers: [
          {
            _id: '1',
            name: 'Fresh Foods Ltd',
            contact: { phone: '+1234567890', email: 'info@freshfoods.com' },
            address: '123 Market Street, City',
            paymentTerms: '30 days',
            rating: 4.5,
            balance: 0,
            active: true,
            createdAt: new Date().toISOString()
          },
          {
            _id: '2',
            name: 'Beverage Distributors',
            contact: { phone: '+0987654321', email: 'sales@beveragedist.com' },
            address: '456 Industrial Avenue, City',
            paymentTerms: '15 days',
            rating: 4.2,
            balance: 0,
            active: true,
            createdAt: new Date().toISOString()
          },
          {
            _id: '3',
            name: 'Meat Suppliers Inc',
            contact: { phone: '+1122334455', email: 'orders@meatsuppliers.com' },
            address: '789 Farm Road, City',
            paymentTerms: '30 days',
            rating: 4.7,
            balance: 0,
            active: true,
            createdAt: new Date().toISOString()
          }
        ],
        pagination: {
          currentPage: 1,
          totalPages: 1,
          totalItems: 3
        }
      }
    };
  },

  getDemoPurchaseOrders: async () => {
    await demoLocalAPI.simulateDelay();
    return {
      success: true,
      data: {
        purchaseOrders: [
          {
            _id: '1',
            supplier: { name: 'Fresh Foods Ltd' },
            grandTotal: 750.25,
            status: 'pending',
            expectedDelivery: new Date(Date.now() + 86400000).toISOString(),
            createdAt: new Date().toISOString(),
            items: [
              { product: { name: 'Tomatoes' }, orderedQty: 100, receivedQty: 0, unitCost: 2.50, total: 250.00 },
              { product: { name: 'Potatoes' }, orderedQty: 200, receivedQty: 0, unitCost: 1.25, total: 250.00 },
              { product: { name: 'Onions' }, orderedQty: 50, receivedQty: 0, unitCost: 3.50, total: 175.00 },
              { product: { name: 'Carrots' }, orderedQty: 30, receivedQty: 0, unitCost: 2.50, total: 75.25 }
            ]
          },
          {
            _id: '2',
            supplier: { name: 'Beverage Distributors' },
            grandTotal: 500.00,
            status: 'approved',
            expectedDelivery: new Date(Date.now() + 172800000).toISOString(),
            createdAt: new Date(Date.now() - 86400000).toISOString(),
            items: [
              { product: { name: 'Coca Cola' }, orderedQty: 300, receivedQty: 0, unitCost: 1.25, total: 375.00 },
              { product: { name: 'Sprite' }, orderedQty: 100, receivedQty: 0, unitCost: 1.25, total: 125.00 }
            ]
          }
        ],
        pagination: {
          currentPage: 1,
          totalPages: 1,
          totalItems: 2
        }
      }
    };
  },

  // NEW: Demo Customer Ledger Functions
  getDemoCustomerLedger: async (customerId) => {
    await demoLocalAPI.simulateDelay();
    
    // Demo ledger data matching your image
    const ledgerData = [
      {
        _id: '1',
        date: new Date('2025-11-09'),
        type: 'debit',
        amount: 4.93,
        description: 'Restaurant Purchase',
        balance: -4.93
      },
      {
        _id: '2',
        date: new Date('2025-11-08'),
        type: 'credit',
        amount: 11.78,
        description: 'Payment Received',
        balance: 6.85
      },
      {
        _id: '3',
        date: new Date('2025-11-07'),
        type: 'debit',
        amount: 1.14,
        description: 'Coffee Order',
        balance: 5.71
      },
      {
        _id: '4',
        date: new Date('2025-11-06'),
        type: 'debit',
        amount: 1.41,
        description: 'Snack Purchase',
        balance: 4.30
      },
      {
        _id: '5',
        date: new Date('2025-11-05'),
        type: 'debit',
        amount: 1.41,
        description: 'Beverage Order',
        balance: 2.89
      }
    ];

    return {
      success: true,
      data: ledgerData
    };
  },

  addDemoLedgerTransaction: async (transactionData) => {
    await demoLocalAPI.simulateDelay();
    
    const newTransaction = {
      _id: Date.now().toString(),
      date: new Date(),
      type: transactionData.type,
      amount: parseFloat(transactionData.amount),
      description: transactionData.description,
      balance: 0 // This would be calculated based on previous transactions
    };

    return {
      success: true,
      message: 'Demo transaction added successfully',
      data: newTransaction
    };
  }
};

// Enhanced utility function to check if we should use demo data
export const shouldUseDemoData = (error) => {
  return error?.code === 'NETWORK_ERROR' || 
         error?.code === 'ECONNREFUSED' || 
         error?.status === 404 ||
         error?.message?.includes('connect') ||
         !navigator.onLine;
};

export default api;
