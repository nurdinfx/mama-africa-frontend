import { realApi, demoLocalAPI, shouldUseDemoData } from '../api/realApi';

/**
 * Get Purchase API instance
 * Returns an API object with purchase-related methods that automatically
 * switches between real API and demo API based on authentication state
 */
export const getPurchaseApi = () => {
  const token = localStorage.getItem('token');
  const isDemoMode = token && token.startsWith('demo-');

  // Helper to wrap API calls with error handling and demo fallback
  const wrapApiCall = async (realApiCall, demoApiCall) => {
    try {
      if (isDemoMode) {
        return await demoApiCall();
      }
      return await realApiCall();
    } catch (error) {
      // If real API fails and we should use demo data, fall back to demo
      if (shouldUseDemoData(error)) {
        console.warn('Real API failed, using demo data:', error);
        return await demoApiCall();
      }
      throw error;
    }
  };

  return {
    // Purchases
    getPurchases: async (params = {}) => {
      return wrapApiCall(
        () => realApi.getPurchases(params),
        () => demoLocalAPI.getDemoPurchases()
      );
    },

    createPurchase: async (data) => {
      return wrapApiCall(
        () => realApi.createPurchase(data),
        () => demoLocalAPI.createDemoPurchase(data)
      );
    },

    getDailyPurchases: async (date) => {
      return wrapApiCall(
        () => realApi.getDailyPurchases(date),
        () => demoLocalAPI.getDemoPurchases()
      );
    },

    // Purchase Orders
    getPurchaseOrders: async (params = {}) => {
      return wrapApiCall(
        () => realApi.getPurchaseOrders(params),
        () => demoLocalAPI.getDemoPurchaseOrders()
      );
    },

    createPurchaseOrder: async (data) => {
      return wrapApiCall(
        () => realApi.createPurchaseOrder(data),
        () => demoLocalAPI.createDemoPurchase(data)
      );
    },

    approvePurchaseOrder: async (id) => {
      return wrapApiCall(
        () => realApi.approvePurchaseOrder(id),
        async () => {
          // Demo implementation
          await demoLocalAPI.simulateDelay();
          return {
            success: true,
            message: 'Demo purchase order approved',
            data: { _id: id, status: 'approved' }
          };
        }
      );
    },

    // Suppliers
    getSuppliers: async (params = {}) => {
      return wrapApiCall(
        () => realApi.getSuppliers(params),
        () => demoLocalAPI.getDemoSuppliers()
      );
    },

    createSupplier: async (data) => {
      return wrapApiCall(
        () => realApi.createSupplier(data),
        async () => {
          await demoLocalAPI.simulateDelay();
          return {
            success: true,
            message: 'Demo supplier created',
            data: {
              ...data,
              _id: 'demo-supplier-' + Date.now(),
              createdAt: new Date().toISOString()
            }
          };
        }
      );
    },

    // Products (for purchase form)
    getProducts: async (params = {}) => {
      return wrapApiCall(
        () => realApi.getProducts(params),
        () => demoLocalAPI.getDemoProducts()
      );
    }
  };
};

