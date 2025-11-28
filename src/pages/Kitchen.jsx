// src/pages/Kitchen.jsx
import React, { useState, useEffect } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { useSocket } from '../contexts/SocketContext';
import { realApi, demoLocalAPI, shouldUseDemoData } from '../api/realApi';

const Kitchen = () => {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const { user } = useAuth();
  const { socket, emit, isConnected } = useSocket();

  useEffect(() => {
    loadKitchenOrders();
    
    // Set up auto-refresh every 10 seconds
    const interval = setInterval(loadKitchenOrders, 10000);
    
    // Listen for new orders via socket if available
    if (socket && isConnected) {
      socket.on('new-order', (newOrder) => {
        console.log('🆕 New order received:', newOrder);
        setOrders(prev => [newOrder, ...prev]);
      });
      
      socket.on('order-status-updated', (updatedOrder) => {
        console.log('🔄 Order status updated:', updatedOrder);
        setOrders(prev =>
          prev.map(order =>
            order._id === updatedOrder._id ? updatedOrder : order
          )
        );
      });
    }

    return () => {
      clearInterval(interval);
      if (socket) {
        socket.off('new-order');
        socket.off('order-status-updated');
      }
    };
  }, [socket, isConnected]);

  const loadKitchenOrders = async () => {
    try {
      setLoading(true);
      setError('');
      
      const response = await realApi.getOrders({
        status: 'pending,confirmed,preparing',
        sortBy: 'createdAt',
        sortOrder: 'asc'
      });

      if (response.success) {
        // Handle different response structures
        let ordersData = response.data || [];
        
        // If response.data is an object with orders property
        if (response.data && response.data.orders) {
          ordersData = response.data.orders;
        }
        
        // Ensure it's an array
        ordersData = Array.isArray(ordersData) ? ordersData : [];
        
        const kitchenOrders = ordersData.filter(order => 
          order.status === 'pending' || 
          order.status === 'confirmed' || 
          order.status === 'preparing'
        );
        
        setOrders(kitchenOrders);
      } else {
        throw new Error(response.message || 'Failed to load kitchen orders');
      }
    } catch (error) {
      console.error('Failed to load kitchen orders:', error);
      
      if (shouldUseDemoData(error)) {
        console.log('Using demo kitchen orders data');
        // For demo, we'll use empty orders array
        setOrders([]);
      } else {
        setError(error.message || 'Failed to load kitchen orders');
      }
    } finally {
      setLoading(false);
    }
  };

  const updateOrderStatus = async (orderId, newStatus) => {
    try {
      const response = await realApi.updateOrderStatus(orderId, { status: newStatus });
      
      if (response.success) {
        setOrders(prev =>
          prev.map(order =>
            order._id === orderId ? { ...order, status: newStatus } : order
          )
        );
        
        // Emit socket event if available
        if (isConnected && emit) {
          emit('order-status-updated', response.data);
        }
        
        if (newStatus === 'ready') {
          // Play notification sound
          try {
            const audio = new Audio('/notification.mp3');
            audio.play().catch(() => {});
          } catch (audioError) {
            console.log('Notification sound not available');
          }
        }
      } else {
        throw new Error(response.message || 'Failed to update order status');
      }
    } catch (error) {
      console.error('Failed to update order status:', error);
      alert(error.message || 'Failed to update order status');
    }
  };

  const getTimeElapsed = (createdAt) => {
    try {
      const diff = Date.now() - new Date(createdAt).getTime();
      const minutes = Math.floor(diff / 60000);
      const hours = Math.floor(minutes / 60);
      
      if (hours > 0) {
        return `${hours}h ${minutes % 60}m ago`;
      }
      return `${minutes}m ago`;
    } catch (error) {
      return 'Recently';
    }
  };

  const getStatusColor = (status) => {
    switch (status) {
      case 'pending': return 'bg-yellow-100 text-yellow-800 border-yellow-200';
      case 'confirmed': return 'bg-blue-100 text-blue-800 border-blue-200';
      case 'preparing': return 'bg-orange-100 text-orange-800 border-orange-200';
      case 'ready': return 'bg-green-100 text-green-800 border-green-200';
      default: return 'bg-gray-100 text-gray-800 border-gray-200';
    }
  };

  const getOrderTypeColor = (orderType) => {
    switch (orderType) {
      case 'dine-in': return 'bg-purple-100 text-purple-800';
      case 'takeaway': return 'bg-orange-100 text-orange-800';
      case 'delivery': return 'bg-teal-100 text-teal-800';
      default: return 'bg-gray-100 text-gray-800';
    }
  };

  // Group orders by status
  const pendingOrders = Array.isArray(orders) ? orders.filter(order => order.status === 'pending' || order.status === 'confirmed') : [];
  const preparingOrders = Array.isArray(orders) ? orders.filter(order => order.status === 'preparing') : [];
  const readyOrders = Array.isArray(orders) ? orders.filter(order => order.status === 'ready') : [];

  if (loading && orders.length === 0) {
    return (
      <div className="flex justify-center items-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-500"></div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-900 text-white p-6">
      <div className="max-w-7xl mx-auto">
        <div className="flex justify-between items-center mb-8">
          <div>
            <h1 className="text-4xl font-bold">Kitchen Display</h1>
            <p className="text-gray-400">Manage and track order preparation</p>
            {error && (
              <div className="mt-2 p-2 bg-red-100 text-red-700 rounded-md text-sm">
                {error}
              </div>
            )}
          </div>
          <div className="text-right">
            <p className="text-lg font-semibold">Chef: {user?.name}</p>
            <p className="text-gray-400">{new Date().toLocaleTimeString()}</p>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Pending Orders */}
          <div className="bg-gray-800 rounded-lg p-6">
            <h2 className="text-2xl font-bold mb-4 text-yellow-400">
              Pending ({pendingOrders.length})
            </h2>
            <div className="space-y-4">
              {pendingOrders.map(order => (
                <OrderCard
                  key={order._id}
                  order={order}
                  onStatusUpdate={updateOrderStatus}
                  getTimeElapsed={getTimeElapsed}
                  getStatusColor={getStatusColor}
                  getOrderTypeColor={getOrderTypeColor}
                  nextStatus="preparing"
                  buttonText="Start Preparing"
                  buttonColor="bg-yellow-500 hover:bg-yellow-600"
                />
              ))}
              
              {pendingOrders.length === 0 && (
                <div className="text-center py-8 text-gray-500">
                  <p className="text-lg">No pending orders</p>
                  <p className="text-sm">New orders will appear here</p>
                </div>
              )}
            </div>
          </div>

          {/* Preparing Orders */}
          <div className="bg-gray-800 rounded-lg p-6">
            <h2 className="text-2xl font-bold mb-4 text-orange-400">
              Preparing ({preparingOrders.length})
            </h2>
            <div className="space-y-4">
              {preparingOrders.map(order => (
                <OrderCard
                  key={order._id}
                  order={order}
                  onStatusUpdate={updateOrderStatus}
                  getTimeElapsed={getTimeElapsed}
                  getStatusColor={getStatusColor}
                  getOrderTypeColor={getOrderTypeColor}
                  nextStatus="ready"
                  buttonText="Mark as Ready"
                  buttonColor="bg-green-500 hover:bg-green-600"
                />
              ))}
              
              {preparingOrders.length === 0 && (
                <div className="text-center py-8 text-gray-500">
                  <p className="text-lg">No orders in preparation</p>
                  <p className="text-sm">Move orders from pending to start</p>
                </div>
              )}
            </div>
          </div>

          {/* Ready Orders */}
          <div className="bg-gray-800 rounded-lg p-6">
            <h2 className="text-2xl font-bold mb-4 text-green-400">
              Ready ({readyOrders.length})
            </h2>
            <div className="space-y-4">
              {readyOrders.map(order => (
                <OrderCard
                  key={order._id}
                  order={order}
                  onStatusUpdate={updateOrderStatus}
                  getTimeElapsed={getTimeElapsed}
                  getStatusColor={getStatusColor}
                  getOrderTypeColor={getOrderTypeColor}
                  showReady={true}
                />
              ))}
              
              {readyOrders.length === 0 && (
                <div className="text-center py-8 text-gray-500">
                  <p className="text-lg">No orders ready</p>
                  <p className="text-sm">Completed orders will appear here</p>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

// Order Card Component
const OrderCard = ({ 
  order, 
  onStatusUpdate, 
  getTimeElapsed, 
  getStatusColor, 
  getOrderTypeColor,
  nextStatus,
  buttonText,
  buttonColor,
  showReady = false 
}) => {
  return (
    <div className={`bg-gray-700 rounded-lg p-4 border-2 ${getStatusColor(order.status)}`}>
      <div className="flex justify-between items-start mb-3">
        <div>
          <h3 className="text-xl font-bold">#{order.orderNumber || order._id}</h3>
          <div className="flex flex-wrap gap-2 mt-1">
            <span className={`inline-block px-2 py-1 rounded text-xs font-medium ${getOrderTypeColor(order.orderType)}`}>
              {order.orderType || 'dine-in'}
            </span>
            {order.tableNumber && (
              <span className="inline-block px-2 py-1 rounded text-xs font-medium bg-blue-100 text-blue-800">
                Table {order.tableNumber}
              </span>
            )}
          </div>
        </div>
        <span className="text-sm text-gray-400">{getTimeElapsed(order.createdAt)}</span>
      </div>
      
      {/* Customer Info */}
      {order.customer && (
        <div className="mb-3">
          <p className="text-sm text-gray-300">
            <strong>Customer:</strong> {order.customer.name || 'Walk-in Customer'}
          </p>
        </div>
      )}
      
      {/* Order Items */}
      <div className="space-y-2 mb-4">
        {Array.isArray(order.items) && order.items.map((item, index) => (
          <div key={index} className="flex justify-between items-center">
            <div>
              <span className="font-medium">
                {item.quantity}x {item.product?.name || item.name || `Item ${index + 1}`}
              </span>
              {item.notes && (
                <span className="ml-2 text-yellow-400 text-sm">*{item.notes}</span>
              )}
            </div>
          </div>
        ))}
        
        {(!order.items || !Array.isArray(order.items) || order.items.length === 0) && (
          <p className="text-gray-400 text-sm">No items in this order</p>
        )}
      </div>
      
      {/* Action Button */}
      {!showReady && (
        <button
          onClick={() => onStatusUpdate(order._id, nextStatus)}
          className={`w-full ${buttonColor} text-white py-2 px-4 rounded-lg font-semibold transition-colors`}
        >
          {buttonText}
        </button>
      )}
      
      {/* Ready Display */}
      {showReady && (
        <div className="text-center py-2 bg-green-500 rounded-lg font-bold">
          READY FOR SERVING
        </div>
      )}
    </div>
  );
};

export default Kitchen;