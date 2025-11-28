import React, { useState, useEffect } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { realApi } from '../api/realApi';
import { Link, useNavigate } from 'react-router-dom';

const Reports = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [reportData, setReportData] = useState(null);
  const [activeReport, setActiveReport] = useState(null);
  const [filters, setFilters] = useState({
    startDate: new Date(new Date().setDate(new Date().getDate() - 30)).toISOString().split('T')[0],
    endDate: new Date().toISOString().split('T')[0],
    paymentMethod: '',
    customer: '',
    status: ''
  });
  const [summary, setSummary] = useState({
    totalAmount: 0,
    totalTransactions: 0,
    vat: 0,
    pending: 0
  });
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 10;

  const reportTypes = [
    { id: 'payment', title: 'Payment Report', icon: '💰' },
    { id: 'product', title: 'Product Report', icon: '🛒' },
    { id: 'mobile-payment', title: 'Mobile Payment Report', icon: '📱' },
    { id: 'audit-trail', title: 'Audit Trail Report', icon: '📹' },
    { id: 'orders', title: 'Orders Report', icon: '📈' },
    { id: 'cashier-handover', title: 'Cashier Handover Report', icon: '👋', route: '/reports/cashier-handover' },
    { id: 'all-cashier-handovers', title: 'All Cashier Handovers', icon: '💰', route: '/reports/cashier-handover' },
    { id: 'previous-payment', title: 'Previous Payment Report', icon: '↔️' },
    { id: 'sms-payment', title: 'SMS Payment Report', icon: '💬' },
    { id: 'advance', title: 'Advance', icon: '⚠️' },
    { id: 'sale', title: 'Sale', icon: '📊' }
  ];

  useEffect(() => {
    if (activeReport) {
      loadReportData(activeReport);
    }
  }, [activeReport, filters]);

  const loadReportData = async (reportId) => {
    try {
      setLoading(true);
      let data = null;

      switch (reportId) {
        case 'payment':
        case 'mobile-payment':
        case 'sms-payment':
        case 'previous-payment':
          const paymentResponse = await realApi.getOrders({
            startDate: filters.startDate,
            endDate: filters.endDate,
            paymentStatus: 'paid',
            paymentMethod: reportId === 'mobile-payment' ? 'mobile' : 
                          reportId === 'sms-payment' ? 'sms' : undefined
          });
          if (paymentResponse.success) {
            const orders = realApi.extractData(paymentResponse) || [];
            const totalAmount = orders.reduce((sum, o) => sum + (o.finalTotal || o.totalAmount || 0), 0);
            const vat = orders.reduce((sum, o) => sum + (o.taxAmount || 0), 0);
            data = {
              type: 'payment',
              orders: orders,
              total: totalAmount,
              count: orders.length,
              vat: vat
            };
          }
          break;

        case 'orders':
        case 'sale':
          const ordersResponse = await realApi.getOrders({
            startDate: filters.startDate,
            endDate: filters.endDate,
            paymentStatus: reportId === 'sale' ? 'paid' : undefined
          });
          if (ordersResponse.success) {
            const orders = realApi.extractData(ordersResponse) || [];
            const paid = orders.filter(o => o.paymentStatus === 'paid');
            const pending = orders.filter(o => o.paymentStatus !== 'paid');
            const totalAmount = paid.reduce((sum, o) => sum + (o.finalTotal || o.totalAmount || 0), 0);
            const pendingAmount = pending.reduce((sum, o) => sum + (o.finalTotal || o.totalAmount || 0), 0);
            const vat = orders.reduce((sum, o) => sum + (o.taxAmount || 0), 0);
            data = {
              type: 'orders',
              orders: orders,
              total: totalAmount,
              pending: pendingAmount,
              count: orders.length,
              vat: vat
            };
          }
          break;

        case 'product':
          const productsResponse = await realApi.getProducts();
          if (productsResponse.success) {
            const products = realApi.extractData(productsResponse) || [];
            data = {
              type: 'product',
              products: products
            };
          }
          break;

        default:
          data = { type: 'coming-soon', message: 'This report is coming soon' };
      }

      setReportData(data);
      if (data && (data.type === 'payment' || data.type === 'orders')) {
        setSummary({
          totalAmount: data.total || 0,
          totalTransactions: data.count || 0,
          vat: data.vat || 0,
          pending: data.pending || 0
        });
      }
    } catch (error) {
      console.error('Failed to load report:', error);
      setReportData({ type: 'error', message: 'Failed to load report data' });
    } finally {
      setLoading(false);
    }
  };

  const handleReportClick = (report) => {
    if (report.route) {
      navigate(report.route);
    } else {
      setActiveReport(report.id);
    }
  };

  const handleBack = () => {
    setActiveReport(null);
    setReportData(null);
  };

  const exportReport = () => {
    if (!reportData || reportData.type === 'coming-soon' || reportData.type === 'error') return;
    
    let csv = '';
    if (reportData.type === 'payment' || reportData.type === 'orders') {
      const headers = ['Order Number', 'Date', 'Customer', 'Amount', 'Status', 'Payment Method'];
      const rows = reportData.orders.map(order => [
        order.orderNumber || order._id,
        new Date(order.createdAt || order.orderDate).toLocaleDateString(),
        order.customer?.name || 'Walk-in',
        (order.finalTotal || order.totalAmount || 0).toFixed(2),
        order.status || 'pending',
        order.paymentMethod || 'cash'
      ]);
      csv = [headers, ...rows].map(row => row.join(',')).join('\n');
    } else if (reportData.type === 'product') {
      const headers = ['Product Name', 'Category', 'Price', 'Stock', 'Cost'];
      const rows = reportData.products.map(product => [
        product.name || '',
        product.category || '',
        (product.price || 0).toFixed(2),
        product.stock || 0,
        (product.cost || product.costPrice || 0).toFixed(2)
      ]);
      csv = [headers, ...rows].map(row => row.join(',')).join('\n');
    }

    if (csv) {
      const blob = new Blob([csv], { type: 'text/csv' });
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${activeReport}-report-${filters.startDate}-${filters.endDate}.csv`;
      a.click();
      window.URL.revokeObjectURL(url);
    }
  };

  // Show report detail view
  if (activeReport && reportData) {
    const selectedReport = reportTypes.find(r => r.id === activeReport);
    const indexOfLastItem = currentPage * itemsPerPage;
    const indexOfFirstItem = indexOfLastItem - itemsPerPage;
    const currentItems = (reportData.orders || []).slice(indexOfFirstItem, indexOfLastItem);
    const totalPages = Math.ceil((reportData.orders || []).length / itemsPerPage);
    
    return (
      <div className="min-h-screen bg-gray-50">
        {/* Header */}
        <div className="bg-blue-600 text-white p-4 shadow-lg">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-4">
              <button
                onClick={handleBack}
                className="text-white hover:bg-blue-700 p-2 rounded-lg transition-colors"
              >
                ← Back
              </button>
              <h1 className="text-2xl font-bold">{selectedReport?.title}</h1>
            </div>
            {reportData.type !== 'coming-soon' && reportData.type !== 'error' && (
              <button
                onClick={exportReport}
                className="bg-white text-blue-600 px-4 py-2 rounded-lg font-medium hover:bg-blue-50"
              >
                Export CSV
              </button>
            )}
          </div>
        </div>

        <div className="p-4">
          {/* Summary Cards */}
          {(reportData.type === 'payment' || reportData.type === 'orders') && (
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-4">
              <div className="bg-white p-4 rounded-lg shadow border-l-4 border-blue-500">
                <h3 className="text-sm font-medium text-gray-600">Total Amount</h3>
                <p className="text-2xl font-bold text-blue-600">
                  ${summary.totalAmount.toFixed(2)}
                </p>
              </div>
              <div className="bg-white p-4 rounded-lg shadow border-l-4 border-green-500">
                <h3 className="text-sm font-medium text-gray-600">VAT</h3>
                <p className="text-2xl font-bold text-green-600">
                  ${summary.vat.toFixed(2)}
                </p>
              </div>
              <div className="bg-white p-4 rounded-lg shadow border-l-4 border-yellow-500">
                <h3 className="text-sm font-medium text-gray-600">Pending</h3>
                <p className="text-2xl font-bold text-yellow-600">
                  ${summary.pending.toFixed(2)}
                </p>
              </div>
              <div className="bg-white p-4 rounded-lg shadow border-l-4 border-purple-500">
                <h3 className="text-sm font-medium text-gray-600">Total Transactions</h3>
                <p className="text-2xl font-bold text-purple-600">{summary.totalTransactions}</p>
              </div>
            </div>
          )}

          {/* Filters */}
          {reportData.type !== 'coming-soon' && reportData.type !== 'error' && (
            <div className="bg-white p-4 rounded-lg shadow mb-4">
              <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
                <div>
                  <label className="block text-xs font-medium text-gray-700 mb-1">Start Date</label>
                  <input
                    type="date"
                    value={filters.startDate}
                    onChange={(e) => setFilters(prev => ({ ...prev, startDate: e.target.value }))}
                    className="w-full border border-gray-300 rounded px-2 py-1 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-700 mb-1">End Date</label>
                  <input
                    type="date"
                    value={filters.endDate}
                    onChange={(e) => setFilters(prev => ({ ...prev, endDate: e.target.value }))}
                    className="w-full border border-gray-300 rounded px-2 py-1 text-sm"
                  />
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
                  <label className="block text-xs font-medium text-gray-700 mb-1">Payment Method</label>
                  <select
                    value={filters.paymentMethod}
                    onChange={(e) => setFilters(prev => ({ ...prev, paymentMethod: e.target.value }))}
                    className="w-full border border-gray-300 rounded px-2 py-1 text-sm"
                  >
                    <option value="">All Methods</option>
                    <option value="cash">Cash</option>
                    <option value="card">Card</option>
                    <option value="mobile">Mobile</option>
                    <option value="sms">SMS</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-700 mb-1">Status</label>
                  <select
                    value={filters.status}
                    onChange={(e) => setFilters(prev => ({ ...prev, status: e.target.value }))}
                    className="w-full border border-gray-300 rounded px-2 py-1 text-sm"
                  >
                    <option value="">All Status</option>
                    <option value="pending">Pending</option>
                    <option value="completed">Completed</option>
                    <option value="paid">Paid</option>
                  </select>
                </div>
              </div>
            </div>
          )}

          {/* Report Content */}
          {loading ? (
            <div className="bg-white p-12 rounded-lg shadow text-center">
              <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-500 mx-auto"></div>
              <p className="mt-4 text-gray-500">Loading report...</p>
            </div>
          ) : reportData.type === 'coming-soon' ? (
            <div className="bg-white p-12 rounded-lg shadow text-center">
              <p className="text-gray-500 text-lg">This report feature is coming soon</p>
            </div>
          ) : reportData.type === 'error' ? (
            <div className="bg-white p-12 rounded-lg shadow text-center">
              <p className="text-red-500 text-lg">{reportData.message}</p>
            </div>
          ) : (
            <div className="bg-white rounded-lg shadow overflow-hidden">
              <div className="overflow-x-auto">
                <table className="min-w-full divide-y divide-gray-200">
                  <thead className="bg-gray-50">
                    {(reportData.type === 'payment' || reportData.type === 'orders') && (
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
                    )}
                  </thead>
                  <tbody className="bg-white divide-y divide-gray-200">
                    {(reportData.type === 'payment' || reportData.type === 'orders') && 
                      (currentItems.length === 0 ? (
                        <tr>
                          <td colSpan="9" className="px-6 py-12 text-center text-gray-500">
                            No data found for the selected period
                          </td>
                        </tr>
                      ) : (
                        currentItems.map((order) => (
                          <tr key={order._id} className="hover:bg-gray-50">
                            <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                              {order.cashier?.name || 'System'}
                            </td>
                            <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">
                              {order.customer?.name || order.customerName || 'Walk-in'}
                            </td>
                            <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                              {order.room || '-'}
                            </td>
                            <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500 capitalize">
                              {order.paymentMethod || 'cash'}
                            </td>
                            <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                              {order.paymentMethod === 'mobile' ? `$${(order.finalTotal || 0).toFixed(2)}` : '-'}
                            </td>
                            <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-green-600">
                              {order.paymentStatus === 'paid' ? `$${(order.finalTotal || 0).toFixed(2)}` : '-'}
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
                                  onClick={() => window.print()}
                                  className="bg-blue-500 hover:bg-blue-600 text-white text-xs px-2 py-1 rounded"
                                  title="Print"
                                >
                                  Print
                                </button>
                                <button
                                  className="bg-green-500 hover:bg-green-600 text-white text-xs px-2 py-1 rounded"
                                  title="View"
                                >
                                  View
                                </button>
                                <button
                                  className="bg-orange-500 hover:bg-orange-600 text-white text-xs px-2 py-1 rounded"
                                  title="Update/Pay"
                                >
                                  Update/Pay
                                </button>
                                <button
                                  className="bg-red-500 hover:bg-red-600 text-white text-xs px-2 py-1 rounded"
                                  title="Delete"
                                >
                                  ×
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))
                      ))
                    }
                  </tbody>
                </table>
              </div>

              {/* Pagination */}
              {totalPages > 1 && (
                <div className="px-6 py-4 border-t border-gray-200 flex justify-between items-center">
                  <p className="text-sm text-gray-700">
                    Total Records: {reportData.orders?.length || 0}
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
          )}
        </div>
      </div>
    );
  }

  // Main grid view
  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <div className="bg-blue-600 text-white p-4 shadow-lg">
        <h1 className="text-2xl font-bold">Reports</h1>
        <p className="text-blue-100 mt-1">View and export financial and operational reports</p>
      </div>

      {/* Main Content */}
      <div className="p-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {reportTypes.map((report) => (
            <button
              key={report.id}
              onClick={() => handleReportClick(report)}
              className="bg-blue-600 hover:bg-blue-700 text-white rounded-lg p-6 text-center transition-all duration-200 transform hover:scale-105 hover:shadow-xl focus:outline-none focus:ring-4 focus:ring-blue-300"
            >
              <div className="text-4xl mb-3">{report.icon}</div>
              <div className="font-semibold text-base">{report.title}</div>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};

export default Reports;
