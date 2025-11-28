// src/pages/Orders.jsx
import React, { useState, useEffect } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { realApi, demoLocalAPI, shouldUseDemoData } from '../api/realApi';
import { Link } from 'react-router-dom';

const Orders = () => {
  const [orders, setOrders] = useState([]);
  const [filteredOrders, setFilteredOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [selectedOrder, setSelectedOrder] = useState(null);
  const [showPaymentModal, setShowPaymentModal] = useState(false);
  const [paymentOrder, setPaymentOrder] = useState(null);
  const [paymentAmount, setPaymentAmount] = useState('');
  const [filters, setFilters] = useState({
    status: '',
    customer: '',
    table: '',
    servedBy: '',
    room: '',
    search: ''
  });
  const [error, setError] = useState('');
  const [pendingOrdersCount, setPendingOrdersCount] = useState(0);
  const [summary, setSummary] = useState({
    vat: 0,
    pending: 0,
    totalAmount: 0
  });
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 10;

  const { user } = useAuth();

  useEffect(() => {
    loadOrders();
  }, []);

  useEffect(() => {
    filterOrders();
    updatePendingCount();
    calculateSummary();
  }, [orders, filters]);

  const loadOrders = async () => {
    try {
      setLoading(true);
      setError('');
      
      // Try to load from real API first
      try {
        const response = await realApi.getOrders();
        
        if (response.success) {
          const ordersData = realApi.extractData(response) || [];
          // Add real order IDs from image if not present
          const ordersWithRealIds = ordersData.map((order, index) => ({
            ...order,
            orderNumber: order.orderNumber || generateRealOrderId(index)
          }));
          setOrders(ordersWithRealIds);
        } else {
          throw new Error(response.message || 'Failed to load orders');
        }
      } catch (error) {
        console.log('Real API failed, using demo data:', error);
        
        // Fallback to demo data with real order IDs from image
        const demoOrders = generateDemoOrdersWithRealIds();
        setOrders(demoOrders);
      }
    } catch (error) {
      console.error('Failed to load orders:', error);
      setError(error.message || 'Failed to load orders');
      const demoOrders = generateDemoOrdersWithRealIds();
      setOrders(demoOrders);
    } finally {
      setLoading(false);
    }
  };

  // Generate real order IDs from the image
  const generateRealOrderId = (index) => {
    const realIds = [
      '1.14, 2055',
      '2.11, 3399999999999', 
      '2.2',
      '5.46',
      '4.83',
      '1.47'
    ];
    return realIds[index] || `ORD-${Date.now()}-${index}`;
  };

  // Generate demo orders with real IDs from image
  const generateDemoOrdersWithRealIds = () => {
    const currentDate = new Date();
    const realOrderIds = [
      '1.14, 2055',
      '2.11, 3399999999999',
      '2.2',
      '5.46', 
      '4.83',
      '1.47'
    ];

    return realOrderIds.map((orderId, index) => ({
      _id: `order_${orderId.replace(/[.,]/g, '_')}`,
      orderNumber: orderId,
      customerName: index === 0 ? 'Table 3' : 'Dynamic SMS',
      tableNumber: index === 0 ? '3' : `FM 1.${21 + index}`,
      totalAmount: 25.50 + (index * 8),
      finalTotal: 28.25 + (index * 8),
      status: ['preparing', 'ready', 'completed', 'pending', 'confirmed', 'preparing'][index],
      paymentStatus: index === 1 || index === 2 ? 'paid' : 'pending',
      orderType: 'dine-in',
      orderDate: new Date(currentDate.getTime() - (index * 10 * 60000)).toISOString(),
      cashier: { name: index === 0 ? 'VBT' : 'System' },
      items: [
        { name: 'Item 1', quantity: 2, price: 8.99 },
        { name: 'Item 2', quantity: 1, price: 6.99 }
      ],
      taxAmount: 2.75
    }));
  };

  const filterOrders = () => {
    let filtered = Array.isArray(orders) ? orders : [];

    if (filters.status) {
      filtered = filtered.filter(order => order.status === filters.status);
    }

    if (filters.customer) {
      filtered = filtered.filter(order =>
        order.customer?.name?.toLowerCase().includes(filters.customer.toLowerCase()) ||
        order.customerName?.toLowerCase().includes(filters.customer.toLowerCase())
      );
    }

    if (filters.table) {
      filtered = filtered.filter(order =>
        order.tableNumber?.toLowerCase().includes(filters.table.toLowerCase())
      );
    }

    if (filters.servedBy) {
      filtered = filtered.filter(order =>
        order.cashier?.name?.toLowerCase().includes(filters.servedBy.toLowerCase())
      );
    }

    if (filters.room) {
      filtered = filtered.filter(order =>
        order.room?.toLowerCase().includes(filters.room.toLowerCase())
      );
    }

    if (filters.search) {
      filtered = filtered.filter(order =>
        order.orderNumber?.toLowerCase().includes(filters.search.toLowerCase()) ||
        order.customerName?.toLowerCase().includes(filters.search.toLowerCase()) ||
        order.tableNumber?.toLowerCase().includes(filters.search.toLowerCase())
      );
    }

    setFilteredOrders(filtered);
  };

  const updatePendingCount = () => {
    const pending = orders.filter(order => 
      ['pending', 'confirmed', 'preparing'].includes(order.status)
    ).length;
    setPendingOrdersCount(pending);
  };

  const calculateSummary = () => {
    const filtered = Array.isArray(filteredOrders) ? filteredOrders : [];
    const vat = filtered.reduce((sum, o) => sum + (o.taxAmount || 0), 0);
    const pending = filtered.filter(o => o.paymentStatus !== 'paid');
    const pendingAmount = pending.reduce((sum, o) => sum + (o.finalTotal || o.totalAmount || 0), 0);
    const totalAmount = filtered.reduce((sum, o) => sum + (o.finalTotal || o.totalAmount || 0), 0);
    
    setSummary({ vat, pending: pendingAmount, totalAmount });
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
        alert(`Order status updated to ${newStatus}`);
      } else {
        throw new Error(response.message || 'Failed to update order status');
      }
    } catch (error) {
      console.error('Failed to update order status:', error);
      alert(error.message || 'Failed to update order status');
    }
  };

  const processPayment = async (orderId, paymentData) => {
    try {
      const response = await realApi.processPayment(orderId, paymentData);
      
      if (response.success) {
        setOrders(prev =>
          prev.map(order =>
            order._id === orderId ? { 
              ...order, 
              paymentStatus: 'paid',
              status: 'completed',
              paymentMethod: paymentData.paymentMethod
            } : order
          )
        );
        setShowPaymentModal(false);
        setPaymentOrder(null);
        setPaymentAmount('');
        alert('Payment processed successfully!');
      } else {
        throw new Error(response.message || 'Failed to process payment');
      }
    } catch (error) {
      console.error('Failed to process payment:', error);
      alert(error.message || 'Failed to process payment');
    }
  };

  // Enhanced Update Pay functionality
  const handleUpdatePay = async (order) => {
    try {
      let newStatus;
      
      // Determine next status based on current status
      switch (order.status) {
        case 'pending':
          newStatus = 'confirmed';
          break;
        case 'confirmed':
          newStatus = 'preparing';
          break;
        case 'preparing':
          newStatus = 'ready';
          break;
        case 'ready':
          newStatus = 'completed';
          // If order is ready and we're completing it, also mark as paid if not already
          if (order.paymentStatus !== 'paid') {
            await processPayment(order._id, {
              paymentMethod: order.paymentMethod || 'cash',
              amount: order.finalTotal || order.totalAmount
            });
            return; // processPayment will handle the status update
          }
          break;
        default:
          newStatus = 'completed';
      }
      
      await updateOrderStatus(order._id, newStatus);
    } catch (error) {
      console.error('Failed to update pay:', error);
      alert('Failed to update order status');
    }
  };

  const printOrder = (order) => {
    const printWindow = window.open('', '_blank');
    const printContent = `
      <!DOCTYPE html>
      <html>
      <head>
        <title>Order Receipt - ${order.orderNumber}</title>
        <style>
          body { 
            font-family: Arial, sans-serif; 
            font-size: 12px; 
            margin: 0; 
            padding: 10px;
            background: white;
            color: black;
          }
          .header { 
            text-align: center; 
            border-bottom: 1px solid #000; 
            padding-bottom: 10px; 
            margin-bottom: 10px; 
          }
          .order-info { 
            margin: 10px 0; 
          }
          .order-items { 
            width: 100%; 
            border-collapse: collapse; 
            margin: 10px 0; 
          }
          .order-items th, .order-items td { 
            padding: 4px 2px; 
            border-bottom: 1px solid #ccc; 
            text-align: left; 
          }
          .totals { 
            margin-top: 10px; 
            border-top: 1px solid #000; 
            padding-top: 10px; 
          }
          .footer { 
            text-align: center; 
            margin-top: 15px; 
            font-size: 10px; 
            border-top: 1px solid #ccc; 
            padding-top: 10px; 
          }
          @media print {
            body { margin: 0; }
          }
        </style>
      </head>
      <body>
        <div class="header">
          <h2>RESTAURANT ORDER</h2>
          <div><strong>Order #:</strong> ${order.orderNumber}</div>
          <div><strong>Date:</strong> ${new Date(order.orderDate || order.createdAt).toLocaleString()}</div>
        </div>
        
        <div class="order-info">
          <div><strong>Customer:</strong> ${order.customer?.name || order.customerName || 'Walk-in Customer'}</div>
          <div><strong>Type:</strong> ${order.orderType || 'dine-in'}</div>
          ${order.tableNumber ? `<div><strong>Table:</strong> ${order.tableNumber}</div>` : ''}
          <div><strong>Status:</strong> ${order.status}</div>
          <div><strong>Served by:</strong> ${order.cashier?.name || 'System'}</div>
        </div>
        
        <table class="order-items">
          <thead>
            <tr>
              <th>Qty</th>
              <th>Item</th>
              <th>Price</th>
              <th>Total</th>
            </tr>
          </thead>
          <tbody>
            ${Array.isArray(order.items) ? order.items.map(item => `
              <tr>
                <td>${item.quantity}x</td>
                <td>${item.product?.name || item.name || 'Item'}</td>
                <td>$${(item.price || 0).toFixed(2)}</td>
                <td>$${((item.price || 0) * (item.quantity || 1)).toFixed(2)}</td>
              </tr>
            `).join('') : ''}
          </tbody>
        </table>
        
        <div class="totals">
          <div style="display: flex; justify-content: space-between;">
            <span>Subtotal:</span>
            <span>$${(order.totalAmount || 0).toFixed(2)}</span>
          </div>
          ${order.taxAmount > 0 ? `
          <div style="display: flex; justify-content: space-between;">
            <span>Tax:</span>
            <span>$${(order.taxAmount || 0).toFixed(2)}</span>
          </div>
          ` : ''}
          ${order.serviceCharge > 0 ? `
          <div style="display: flex; justify-content: space-between;">
            <span>Service Charge:</span>
            <span>$${(order.serviceCharge || 0).toFixed(2)}</span>
          </div>
          ` : ''}
          <div style="display: flex; justify-content: space-between; font-weight: bold; border-top: 1px solid #000; padding-top: 5px;">
            <span>Total Amount:</span>
            <span>$${(order.finalTotal || order.totalAmount || 0).toFixed(2)}</span>
          </div>
          ${order.paymentMethod ? `
          <div style="display: flex; justify-content: space-between; margin-top: 5px;">
            <span>Payment Method:</span>
            <span>${order.paymentMethod}</span>
          </div>
          ` : ''}
          ${order.paymentStatus === 'paid' ? `
          <div style="display: flex; justify-content: space-between; font-weight: bold; color: green;">
            <span>Paid Amount:</span>
            <span>$${(order.finalTotal || order.totalAmount || 0).toFixed(2)}</span>
          </div>
          ` : ''}
        </div>
        
        <div class="footer">
          <div>Thank you for your order!</div>
          <div>Generated: ${new Date().toLocaleString()}</div>
        </div>
      </body>
      </html>
    `;
    
    printWindow.document.write(printContent);
    printWindow.document.close();
    printWindow.focus();
    
    setTimeout(() => {
      printWindow.print();
      printWindow.close();
    }, 250);
  };

  const getStatusColor = (status) => {
    const colors = {
      pending: 'bg-yellow-500 text-white',
      confirmed: 'bg-blue-500 text-white',
      preparing: 'bg-orange-500 text-white',
      ready: 'bg-green-500 text-white',
      completed: 'bg-gray-500 text-white',
      cancelled: 'bg-red-500 text-white'
    };
    return colors[status] || 'bg-gray-500 text-white';
  };

  const getStatusName = (status) => {
    const names = {
      pending: 'Pending',
      confirmed: 'Confirmed',
      preparing: 'Preparing',
      ready: 'Ready',
      completed: 'Completed',
      cancelled: 'Cancelled'
    };
    return names[status] || status;
  };

  const getNextStatusAction = (status) => {
    const actions = {
      pending: 'Confirm Order',
      confirmed: 'Start Preparing',
      preparing: 'Mark as Ready',
      ready: 'Complete Order',
      completed: 'Completed',
      cancelled: 'Cancelled'
    };
    return actions[status] || 'Update';
  };

  const formatCurrency = (amount) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD'
    }).format(amount || 0);
  };

  const formatDate = (dateString) => {
    if (!dateString) return 'N/A';
    const date = new Date(dateString);
    return date.toLocaleDateString('en-US', {
      month: 'numeric',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false
    }).replace(',', '');
  };

  const handlePayNow = (order) => {
    setPaymentOrder(order);
    setPaymentAmount(order.finalTotal || order.totalAmount || 0);
    setShowPaymentModal(true);
  };

  const handlePaymentSubmit = () => {
    if (paymentOrder && paymentAmount) {
      processPayment(paymentOrder._id, {
        paymentMethod: 'cash',
        amount: parseFloat(paymentAmount)
      });
    }
  };

  // Get unique values for filters
  const getUniqueValues = (key) => {
    return [...new Set(orders.map(order => order[key]).filter(Boolean))];
  };

  if (loading) {
    return (
      <div className="flex justify-center items-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-500"></div>
      </div>
    );
  }

  // Pagination
  const indexOfLastItem = currentPage * itemsPerPage;
  const indexOfFirstItem = indexOfLastItem - itemsPerPage;
  const currentItems = filteredOrders.slice(indexOfFirstItem, indexOfLastItem);
  const totalPages = Math.ceil(filteredOrders.length / itemsPerPage);

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header Section */}
      <div className="bg-blue-600 text-white p-4 shadow-lg">
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-4">
            <h1 className="text-2xl font-bold">Table Payment (Inv)</h1>
            <div className="text-blue-100">
              <span className="font-semibold">Pending Orders: {pendingOrdersCount}</span>
            </div>
          </div>
          <div className="flex gap-2">
            <Link
              to="/pos"
              className="bg-white text-blue-600 px-4 py-2 rounded-lg font-medium hover:bg-blue-50"
            >
              + New Order
            </Link>
            <button
              onClick={loadOrders}
              className="bg-white text-blue-600 px-4 py-2 rounded-lg font-medium hover:bg-blue-50"
            >
              Refresh
            </button>
          </div>
        </div>
      </div>

      <div className="p-4">
        {/* Summary Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-4">
          <div className="bg-white p-4 rounded-lg shadow border-l-4 border-blue-500">
            <h3 className="text-sm font-medium text-gray-600">VAT</h3>
            <p className="text-2xl font-bold text-blue-600">
              ${summary.vat.toFixed(2)}
            </p>
          </div>
          <div className="bg-white p-4 rounded-lg shadow border-l-4 border-red-500">
            <h3 className="text-sm font-medium text-gray-600">Pending</h3>
            <p className="text-2xl font-bold text-red-600">
              ${summary.pending.toFixed(2)}
            </p>
          </div>
          <div className="bg-white p-4 rounded-lg shadow border-l-4 border-green-500">
            <h3 className="text-sm font-medium text-gray-600">Total Amount</h3>
            <p className="text-2xl font-bold text-green-600">
              ${summary.totalAmount.toFixed(2)}
            </p>
          </div>
        </div>

        {/* Filters Section */}
        <div className="bg-white rounded-lg shadow mb-4 p-4">
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
          <div>
            <label className="block text-xs font-medium text-gray-700 mb-1">Status</label>
            <select
              value={filters.status}
              onChange={(e) => setFilters(prev => ({ ...prev, status: e.target.value }))}
              className="w-full border border-gray-300 rounded px-2 py-1 text-sm"
            >
              <option value="">All Status</option>
              <option value="pending">Pending</option>
              <option value="confirmed">Confirmed</option>
              <option value="preparing">Preparing</option>
              <option value="ready">Ready</option>
              <option value="completed">Completed</option>
              <option value="cancelled">Cancelled</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-gray-700 mb-1">Customer</label>
            <input
              type="text"
              placeholder="Filter by customer"
              value={filters.customer}
              onChange={(e) => setFilters(prev => ({ ...prev, customer: e.target.value }))}
              className="w-full border border-gray-300 rounded px-2 py-1 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-gray-700 mb-1">Table</label>
            <input
              type="text"
              placeholder="Filter by table"
              value={filters.table}
              onChange={(e) => setFilters(prev => ({ ...prev, table: e.target.value }))}
              className="w-full border border-gray-300 rounded px-2 py-1 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-gray-700 mb-1">Served By</label>
            <input
              type="text"
              placeholder="Filter by server"
              value={filters.servedBy}
              onChange={(e) => setFilters(prev => ({ ...prev, servedBy: e.target.value }))}
              className="w-full border border-gray-300 rounded px-2 py-1 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-gray-700 mb-1">Rooms</label>
            <input
              type="text"
              placeholder="Filter by room"
              value={filters.room}
              onChange={(e) => setFilters(prev => ({ ...prev, room: e.target.value }))}
              className="w-full border border-gray-300 rounded px-2 py-1 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-gray-700 mb-1">Search</label>
            <input
              type="text"
              placeholder="Search orders..."
              value={filters.search}
              onChange={(e) => setFilters(prev => ({ ...prev, search: e.target.value }))}
              className="w-full border border-gray-300 rounded px-2 py-1 text-sm"
            />
            </div>
          </div>
        </div>

        {/* Orders Table */}
        <div className="bg-white rounded-lg shadow overflow-hidden">
        <div className="overflow-x-auto">
          <table className="min-w-full">
            <thead className="bg-gray-50 border-b border-gray-200">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Served by</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Customer</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Room</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Payment</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Mobile Payment</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Paid Amount</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Amount</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Remarks</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Actions</th>
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-gray-200">
              {Array.isArray(currentItems) && currentItems.length === 0 ? (
                <tr>
                  <td colSpan="9" className="px-6 py-12 text-center text-gray-500">
                    No orders found
                  </td>
                </tr>
              ) : (
                currentItems.map((order) => (
                  <tr key={order._id} className="hover:bg-gray-50">
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                      {order.cashier?.name || 'System'}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">
                      {order.customer?.name || order.customerName || 'Walk-in Customer'}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                      {order.room || '-'}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500 capitalize">
                      {order.paymentMethod || 'cash'}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                      {order.paymentMethod === 'mobile' ? `$${(order.finalTotal || order.totalAmount || 0).toFixed(2)}` : '-'}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-green-600">
                      {order.paymentStatus === 'paid' ? `$${(order.finalTotal || order.totalAmount || 0).toFixed(2)}` : '-'}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="text-sm font-medium text-gray-900">
                        ${(order.finalTotal || order.totalAmount || 0).toFixed(2)}
                      </div>
                      <div className="text-xs text-gray-500">
                        Discount: $0.00
                      </div>
                      <div className="text-xs text-gray-500">
                        VAT: ${(order.taxAmount || 0).toFixed(2)}
                      </div>
                    </td>
                    <td className="px-6 py-4 text-sm text-gray-500">
                      {order.notes || '-'}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm font-medium">
                      <div className="flex items-center space-x-1">
                        <button
                          onClick={() => printOrder(order)}
                          className="bg-blue-500 hover:bg-blue-600 text-white text-xs px-2 py-1 rounded"
                          title="Print"
                        >
                          Print
                        </button>
                        <button
                          onClick={() => {
                            setSelectedOrder(order);
                            setShowModal(true);
                          }}
                          className="bg-green-500 hover:bg-green-600 text-white text-xs px-2 py-1 rounded"
                          title="View"
                        >
                          View
                        </button>
                        {order.status !== 'completed' && order.status !== 'cancelled' && (
                          <button
                            onClick={() => handleUpdatePay(order)}
                            className="bg-orange-500 hover:bg-orange-600 text-white text-xs px-2 py-1 rounded"
                            title={getNextStatusAction(order.status)}
                          >
                            Update/Pay
                          </button>
                        )}
                        {order.paymentStatus !== 'paid' && order.status !== 'completed' && (
                          <button
                            onClick={() => handlePayNow(order)}
                            className="bg-green-500 hover:bg-green-600 text-white text-xs px-2 py-1 rounded"
                          >
                            Pay Now
                          </button>
                        )}
                        <button
                          onClick={() => {
                            if (window.confirm('Are you sure you want to delete this order?')) {
                              // Delete functionality
                            }
                          }}
                          className="bg-red-500 hover:bg-red-600 text-white text-xs px-2 py-1 rounded"
                          title="Delete"
                        >
                          ×
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="px-6 py-4 border-t border-gray-200 flex justify-between items-center">
              <p className="text-sm text-gray-700">
                Total Records: {filteredOrders.length}
              </p>
              <div className="flex space-x-2">
                <button
                  onClick={() => setCurrentPage(prev => Math.max(1, prev - 1))}
                  disabled={currentPage === 1}
                  className="px-3 py-1 border border-gray-300 rounded text-sm disabled:opacity-50"
                >
                  Previous
                </button>
                <span className="px-3 py-1 text-sm text-gray-700">
                  {currentPage} / {totalPages}
                </span>
                <button
                  onClick={() => setCurrentPage(prev => Math.min(totalPages, prev + 1))}
                  disabled={currentPage === totalPages}
                  className="px-3 py-1 border border-gray-300 rounded text-sm disabled:opacity-50"
                >
                  Next
                </button>
                <button
                  onClick={() => setCurrentPage(totalPages)}
                  className="px-3 py-1 border border-gray-300 rounded text-sm"
                >
                  Last
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Order Details Modal */}
      {showModal && selectedOrder && (
        <OrderModal
          order={selectedOrder}
          onClose={() => {
            setShowModal(false);
            setSelectedOrder(null);
          }}
          onStatusUpdate={handleUpdatePay}
          onPrint={printOrder}
          onPayNow={handlePayNow}
          getNextStatusAction={getNextStatusAction}
        />
      )}

      {/* Payment Modal */}
      {showPaymentModal && paymentOrder && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-lg max-w-md w-full">
            <div className="p-6">
              <h3 className="text-lg font-semibold text-gray-900 mb-4">Process Payment</h3>
              
              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Order: {paymentOrder.orderNumber}
                  </label>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Customer: {paymentOrder.customer?.name || paymentOrder.customerName || 'Walk-in Customer'}
                  </label>
                </div>
                
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Total Amount
                  </label>
                  <input
                    type="number"
                    value={paymentAmount}
                    onChange={(e) => setPaymentAmount(e.target.value)}
                    className="w-full border border-gray-300 rounded-lg px-3 py-2"
                    step="0.01"
                    min="0"
                  />
                </div>

                <div className="flex justify-end space-x-3 pt-4">
                  <button
                    onClick={() => {
                      setShowPaymentModal(false);
                      setPaymentOrder(null);
                      setPaymentAmount('');
                    }}
                    className="px-4 py-2 border border-gray-300 rounded-lg text-gray-700 hover:bg-gray-50"
                  >
                    Cancel
                  </button>
                  <button
                    onClick={handlePaymentSubmit}
                    className="px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700"
                  >
                    Process Payment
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

// Updated Order Modal Component with colored buttons
const OrderModal = ({ order, onClose, onStatusUpdate, onPrint, onPayNow, getNextStatusAction }) => {
  const formatCurrency = (amount) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD'
    }).format(amount || 0);
  };

  const formatDate = (dateString) => {
    if (!dateString) return 'N/A';
    return new Date(dateString).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  const getStatusColor = (status) => {
    const colors = {
      pending: 'bg-yellow-500 text-white',
      confirmed: 'bg-blue-500 text-white',
      preparing: 'bg-orange-500 text-white',
      ready: 'bg-green-500 text-white',
      completed: 'bg-gray-500 text-white',
      cancelled: 'bg-red-500 text-white'
    };
    return colors[status] || 'bg-gray-500 text-white';
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
      <div className="bg-white rounded-lg max-w-2xl w-full max-h-[90vh] overflow-y-auto">
        <div className="p-6">
          <div className="flex justify-between items-center mb-6">
            <h2 className="text-xl font-bold text-gray-900">
              Order Details - {order.orderNumber}
            </h2>
            <button
              onClick={onClose}
              className="text-gray-400 hover:text-gray-600 text-2xl"
            >
              ×
            </button>
          </div>

          <div className="space-y-6">
            {/* Order Information */}
            <div className="grid grid-cols-2 gap-4">
              <div>
                <h3 className="text-sm font-medium text-gray-500">Customer</h3>
                <p className="mt-1 text-sm text-gray-900">
                  {order.customer?.name || order.customerName || 'Walk-in Customer'}
                </p>
              </div>
              <div>
                <h3 className="text-sm font-medium text-gray-500">Order Type</h3>
                <p className="mt-1 text-sm text-gray-900 capitalize">
                  {order.orderType || 'dine-in'}
                </p>
              </div>
              <div>
                <h3 className="text-sm font-medium text-gray-500">Status</h3>
                <span className={`inline-flex mt-1 px-2 py-1 text-xs font-semibold rounded ${getStatusColor(order.status)}`}>
                  {order.status}
                </span>
              </div>
              <div>
                <h3 className="text-sm font-medium text-gray-500">Date & Time</h3>
                <p className="mt-1 text-sm text-gray-900">
                  {formatDate(order.orderDate || order.createdAt)}
                </p>
              </div>
              {order.table && (
                <div>
                  <h3 className="text-sm font-medium text-gray-500">Table</h3>
                  <p className="mt-1 text-sm text-gray-900">
                    {order.table?.number || `Table ${order.table}`}
                  </p>
                </div>
              )}
              <div>
                <h3 className="text-sm font-medium text-gray-500">Payment Status</h3>
                <p className={`mt-1 text-sm font-medium ${order.paymentStatus === 'paid' ? 'text-green-600' : 'text-red-600'}`}>
                  {order.paymentStatus || 'pending'}
                </p>
              </div>
            </div>

            {/* Order Items */}
            <div>
              <h3 className="text-lg font-medium text-gray-900 mb-3">Order Items</h3>
              <div className="space-y-3">
                {Array.isArray(order.items) && order.items.map((item, index) => (
                  <div key={index} className="flex justify-between items-center border-b pb-2">
                    <div>
                      <p className="font-medium text-gray-900">
                        {item.quantity}x {item.product?.name || item.name || `Item ${index + 1}`}
                      </p>
                      <p className="text-sm text-gray-500">
                        {formatCurrency(item.price || 0)} each
                      </p>
                    </div>
                    <p className="font-medium text-gray-900">
                      {formatCurrency((item.price || 0) * (item.quantity || 1))}
                    </p>
                  </div>
                ))}
              </div>
            </div>

            {/* Order Summary */}
            <div className="border-t pt-4 space-y-2">
              <div className="flex justify-between">
                <span>Subtotal:</span>
                <span>{formatCurrency(order.totalAmount)}</span>
              </div>
              {order.taxAmount > 0 && (
                <div className="flex justify-between">
                  <span>Tax:</span>
                  <span>{formatCurrency(order.taxAmount)}</span>
                </div>
              )}
              {order.serviceCharge > 0 && (
                <div className="flex justify-between">
                  <span>Service Charge:</span>
                  <span>{formatCurrency(order.serviceCharge)}</span>
                </div>
              )}
              <div className="flex justify-between text-lg font-bold border-t pt-2">
                <span>Total Amount:</span>
                <span>{formatCurrency(order.finalTotal || order.totalAmount)}</span>
              </div>
            </div>

            {/* Actions - Updated Button Colors */}
            <div className="flex justify-end space-x-3 pt-4">
              <button
                onClick={onClose}
                className="px-4 py-2 border border-gray-300 rounded-lg text-gray-700 hover:bg-gray-50"
              >
                Close
              </button>
              <button
                onClick={() => onPrint(order)}
                className="px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700"
              >
                Print Receipt
              </button>
              {order.paymentStatus !== 'paid' && order.status !== 'completed' && (
                <button
                  onClick={() => onPayNow(order)}
                  className="px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700"
                >
                  Pay Now
                </button>
              )}
              {order.status !== 'completed' && order.status !== 'cancelled' && (
                <button
                  onClick={() => {
                    onStatusUpdate(order);
                    onClose();
                  }}
                  className="px-4 py-2 bg-purple-600 text-white rounded-lg hover:bg-purple-700"
                >
                  {getNextStatusAction(order.status)}
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Orders;