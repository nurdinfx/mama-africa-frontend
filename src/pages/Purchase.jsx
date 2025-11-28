import React, { useState } from 'react';
import PurchaseProducts from '../components/purchase/PurchaseProducts';
import PurchaseOrders from '../components/purchase/PurchaseOrders';
import Suppliers from '../components/purchase/Suppliers';
import ProductReport from '../components/purchase/ProductReport';
import DailyTransactions from '../components/purchase/DailyTransactions';

const Purchase = () => {
  const [activeView, setActiveView] = useState(null);

  const purchaseModules = [
    {
      id: 'products',
      title: 'Purchase Products',
      icon: '🛒',
      component: PurchaseProducts
    },
    {
      id: 'orders',
      title: 'Purchase Orders',
      icon: '📋',
      component: PurchaseOrders
    },
    {
      id: 'suppliers',
      title: 'Suppliers',
      icon: '🏢',
      component: Suppliers
    },
    {
      id: 'report',
      title: 'Product Report',
      icon: '📊',
      component: ProductReport
    },
    {
      id: 'transactions',
      title: 'Daily Purchase Transactions',
      icon: '📄',
      component: DailyTransactions
    }
  ];

  const ActiveComponent = activeView ? purchaseModules.find(m => m.id === activeView)?.component : null;

  // Safe component renderer
  const renderActiveComponent = () => {
    if (!ActiveComponent) return null;
    
    try {
      return React.createElement(ActiveComponent, {
        // Pass any common props that your components might need
        key: activeView
      });
    } catch (error) {
      console.error(`Error rendering ${activeView}:`, error);
      return (
        <div className="p-8 text-center">
          <div className="bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded">
            <h3 className="font-bold text-lg mb-2">Component Error</h3>
            <p>Failed to load {purchaseModules.find(m => m.id === activeView)?.title}</p>
            <p className="text-sm mt-2">{error.message}</p>
            <button
              onClick={() => setActiveView(null)}
              className="mt-4 bg-red-600 hover:bg-red-700 text-white px-4 py-2 rounded"
            >
              Go Back
            </button>
          </div>
        </div>
      );
    }
  };

  if (ActiveComponent) {
    return (
      <div className="min-h-screen bg-gray-50">
        <div className="bg-blue-600 text-white p-4 shadow-lg">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-4">
              <button
                onClick={() => setActiveView(null)}
                className="text-white hover:bg-blue-700 p-2 rounded-lg transition-colors flex items-center space-x-2"
              >
                <span>←</span>
                <span>Back to Purchase</span>
              </button>
              <h1 className="text-2xl font-bold">
                {purchaseModules.find(m => m.id === activeView)?.title}
              </h1>
            </div>
            <div className="text-blue-200">
              {purchaseModules.find(m => m.id === activeView)?.icon}
            </div>
          </div>
        </div>
        <div className="p-4">
          {renderActiveComponent()}
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <div className="bg-blue-600 text-white p-6 shadow-lg">
        <div className="max-w-6xl mx-auto">
          <h1 className="text-3xl font-bold mb-2">Purchase Management</h1>
          <p className="text-blue-200">Manage your inventory, suppliers, and purchase orders</p>
        </div>
      </div>

      {/* Main Content - Button Grid */}
      <div className="p-8">
        <div className="max-w-6xl mx-auto">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
            {purchaseModules.map((module) => (
              <button
                key={module.id}
                onClick={() => setActiveView(module.id)}
                className="bg-white hover:bg-blue-50 border border-blue-200 rounded-xl p-6 text-center transition-all duration-200 transform hover:scale-105 hover:shadow-lg focus:outline-none focus:ring-4 focus:ring-blue-300 group"
              >
                <div className="text-4xl mb-4 group-hover:scale-110 transition-transform duration-200">
                  {module.icon}
                </div>
                <div className="font-semibold text-lg text-gray-800 group-hover:text-blue-700 mb-2">
                  {module.title}
                </div>
                <div className="text-sm text-gray-500 group-hover:text-blue-600">
                  Click to open
                </div>
              </button>
            ))}
          </div>

          {/* Quick Stats or Info Section */}
          <div className="mt-12 bg-white rounded-xl p-6 shadow-sm border border-gray-200">
            <h2 className="text-xl font-semibold text-gray-800 mb-4">Purchase Overview</h2>
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              <div className="text-center p-4 bg-blue-50 rounded-lg">
                <div className="text-2xl font-bold text-blue-600">5</div>
                <div className="text-sm text-gray-600">Modules</div>
              </div>
              <div className="text-center p-4 bg-green-50 rounded-lg">
                <div className="text-2xl font-bold text-green-600">🛒</div>
                <div className="text-sm text-gray-600">Products</div>
              </div>
              <div className="text-center p-4 bg-purple-50 rounded-lg">
                <div className="text-2xl font-bold text-purple-600">📋</div>
                <div className="text-sm text-gray-600">Orders</div>
              </div>
              <div className="text-center p-4 bg-orange-50 rounded-lg">
                <div className="text-2xl font-bold text-orange-600">🏢</div>
                <div className="text-sm text-gray-600">Suppliers</div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Purchase;