// src/pages/Finance.jsx
import React, { useState, useEffect } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { realApi } from '../api/realApi';
import { Link } from 'react-router-dom';

const Finance = () => {
  const [expenses, setExpenses] = useState([]);
  const [orders, setOrders] = useState([]);
  const [filteredExpenses, setFilteredExpenses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filters, setFilters] = useState({
    category: '',
    startDate: '',
    endDate: ''
  });
  const [financialStats, setFinancialStats] = useState({
    totalRevenue: 0,
    totalExpenses: 0,
    netProfit: 0,
    monthlyRevenue: 0,
    monthlyExpenses: 0
  });
  const [error, setError] = useState('');

  const { user } = useAuth();

  useEffect(() => {
    loadFinancialData();
  }, []);

  useEffect(() => {
    filterExpenses();
    calculateStats();
  }, [expenses, orders, filters]);

  const loadFinancialData = async () => {
    try {
      setLoading(true);
      setError('');
      
      // Load both expenses and orders for complete financial picture
      const [expensesResponse, ordersResponse] = await Promise.all([
        realApi.getExpenses(),
        realApi.getOrders()
      ]);
      
      if (expensesResponse.success) {
        const expensesData = realApi.extractData(expensesResponse) || [];
        setExpenses(expensesData);
      } else {
        throw new Error(expensesResponse.message || 'Failed to load expenses');
      }

      if (ordersResponse.success) {
        const ordersData = realApi.extractData(ordersResponse) || [];
        setOrders(ordersData);
      } else {
        console.warn('Failed to load orders, using empty array');
        setOrders([]);
      }
      
    } catch (error) {
      console.error('Failed to load financial data:', error);
      setError('Failed to load financial data: ' + error.message);
      setExpenses([]);
      setOrders([]);
    } finally {
      setLoading(false);
    }
  };

  const filterExpenses = () => {
    let filtered = Array.isArray(expenses) ? expenses : [];

    if (filters.category) {
      filtered = filtered.filter(expense => expense.category === filters.category);
    }

    if (filters.startDate) {
      filtered = filtered.filter(expense => 
        new Date(expense.date) >= new Date(filters.startDate)
      );
    }

    if (filters.endDate) {
      filtered = filtered.filter(expense => 
        new Date(expense.date) <= new Date(filters.endDate)
      );
    }

    setFilteredExpenses(filtered);
  };

  const calculateStats = () => {
    const expensesArray = Array.isArray(filteredExpenses) ? filteredExpenses : [];
    const ordersArray = Array.isArray(orders) ? orders : [];
    
    // Calculate total expenses
    const totalExpenses = expensesArray.reduce((sum, expense) => sum + (expense.amount || 0), 0);
    
    // Calculate revenue from completed orders
    const completedOrders = ordersArray.filter(order => 
      order.status === 'completed' || order.status === 'paid'
    );
    
    const totalRevenue = completedOrders.reduce((sum, order) => 
      sum + (order.finalTotal || order.totalAmount || 0), 0
    );
    
    // Calculate monthly figures (last 30 days)
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
    
    const monthlyExpenses = expensesArray
      .filter(expense => new Date(expense.date) >= thirtyDaysAgo)
      .reduce((sum, expense) => sum + (expense.amount || 0), 0);
    
    const monthlyRevenue = completedOrders
      .filter(order => new Date(order.orderDate || order.createdAt) >= thirtyDaysAgo)
      .reduce((sum, order) => sum + (order.finalTotal || order.totalAmount || 0), 0);

    setFinancialStats({
      totalRevenue,
      totalExpenses,
      netProfit: totalRevenue - totalExpenses,
      monthlyRevenue,
      monthlyExpenses
    });
  };


  const getCategoryColor = (category) => {
    const colors = {
      food: 'bg-green-100 text-green-800',
      supplies: 'bg-blue-100 text-blue-800',
      utilities: 'bg-yellow-100 text-yellow-800',
      salaries: 'bg-purple-100 text-purple-800',
      rent: 'bg-red-100 text-red-800',
      maintenance: 'bg-orange-100 text-orange-800',
      other: 'bg-gray-100 text-gray-800'
    };
    return colors[category] || colors.other;
  };

  const getCategoryName = (category) => {
    const names = {
      food: 'Food & Ingredients',
      supplies: 'Supplies',
      utilities: 'Utilities',
      salaries: 'Salaries',
      rent: 'Rent',
      maintenance: 'Maintenance',
      other: 'Other'
    };
    return names[category] || category;
  };

  const categories = ['food', 'supplies', 'utilities', 'salaries', 'rent', 'maintenance', 'other'];

  if (loading) {
    return (
      <div className="flex justify-center items-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-500"></div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Finance Reports</h1>
          <p className="text-gray-600">Financial overview: revenue, expenses, and profit tracking</p>
          {error && (
            <div className="mt-2 p-2 bg-red-100 text-red-700 rounded-md text-sm">
              {error}
            </div>
          )}
        </div>
        <div className="flex gap-2">
          <Link
            to="/reports"
            className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg font-medium"
          >
            View Detailed Reports
          </Link>
        </div>
      </div>

      {/* Financial Overview */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-6">
        <div className="bg-white p-6 rounded-lg shadow border-l-4 border-green-500">
          <h3 className="text-lg font-semibold text-gray-900">Total Revenue</h3>
          <p className="text-3xl font-bold text-green-600">
            ${financialStats.totalRevenue.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </p>
          <p className="text-sm text-gray-500 mt-1">From {orders.filter(o => o.status === 'completed' || o.status === 'paid').length} completed orders</p>
        </div>

        <div className="bg-white p-6 rounded-lg shadow border-l-4 border-red-500">
          <h3 className="text-lg font-semibold text-gray-900">Total Expenses</h3>
          <p className="text-3xl font-bold text-red-600">
            ${financialStats.totalExpenses.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </p>
          <p className="text-sm text-gray-500 mt-1">{expenses.length} expense records</p>
        </div>

        <div className="bg-white p-6 rounded-lg shadow border-l-4 border-blue-500">
          <h3 className="text-lg font-semibold text-gray-900">Net Profit</h3>
          <p className={`text-3xl font-bold ${
            financialStats.netProfit >= 0 ? 'text-blue-600' : 'text-red-600'
          }`}>
            ${financialStats.netProfit.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </p>
          <p className="text-sm text-gray-500 mt-1">
            {financialStats.netProfit >= 0 ? 'Profit' : 'Loss'}
          </p>
        </div>

        <div className="bg-white p-6 rounded-lg shadow border-l-4 border-purple-500">
          <h3 className="text-lg font-semibold text-gray-900">Monthly Revenue</h3>
          <p className="text-3xl font-bold text-purple-600">
            ${financialStats.monthlyRevenue.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </p>
          <p className="text-sm text-gray-500 mt-1">Last 30 days</p>
        </div>

        <div className="bg-white p-6 rounded-lg shadow border-l-4 border-orange-500">
          <h3 className="text-lg font-semibold text-gray-900">Monthly Expenses</h3>
          <p className="text-3xl font-bold text-orange-600">
            ${financialStats.monthlyExpenses.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </p>
          <p className="text-sm text-gray-500 mt-1">Last 30 days</p>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white p-4 rounded-lg shadow">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Category</label>
            <select
              value={filters.category}
              onChange={(e) => setFilters(prev => ({ ...prev, category: e.target.value }))}
              className="w-full border border-gray-300 rounded-lg px-3 py-2"
            >
              <option value="">All Categories</option>
              {categories.map(category => (
                <option key={category} value={category}>{getCategoryName(category)}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Start Date</label>
            <input
              type="date"
              value={filters.startDate}
              onChange={(e) => setFilters(prev => ({ ...prev, startDate: e.target.value }))}
              className="w-full border border-gray-300 rounded-lg px-3 py-2"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">End Date</label>
            <input
              type="date"
              value={filters.endDate}
              onChange={(e) => setFilters(prev => ({ ...prev, endDate: e.target.value }))}
              className="w-full border border-gray-300 rounded-lg px-3 py-2"
            />
          </div>

          <div className="flex items-end">
            <button
              onClick={() => setFilters({ category: '', startDate: '', endDate: '' })}
              className="w-full bg-gray-500 hover:bg-gray-600 text-white py-2 px-4 rounded-lg"
            >
              Clear Filters
            </button>
          </div>
        </div>
      </div>

      {/* Expenses Table */}
      <div className="bg-white rounded-lg shadow overflow-hidden">
        <div className="p-6 border-b">
          <h2 className="text-lg font-semibold text-gray-900">Expense History</h2>
          <p className="text-sm text-gray-500 mt-1">
            Showing {filteredExpenses.length} of {expenses.length} expenses
          </p>
        </div>
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-gray-200">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Description</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Category</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Amount</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Date</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Recorded By</th>
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-gray-200">
              {Array.isArray(filteredExpenses) && filteredExpenses.map((expense) => (
                <tr key={expense._id} className="hover:bg-gray-50">
                  <td className="px-6 py-4 whitespace-nowrap">
                    <div>
                      <div className="text-sm font-medium text-gray-900">
                        {expense.description}
                      </div>
                      {expense.notes && (
                        <div className="text-sm text-gray-500">
                          {expense.notes}
                        </div>
                      )}
                    </div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${getCategoryColor(expense.category)}`}>
                      {getCategoryName(expense.category)}
                    </span>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-red-600">
                    -${(expense.amount || 0).toFixed(2)}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                    {expense.date ? new Date(expense.date).toLocaleDateString() : 'N/A'}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                    {expense.recordedBy?.name || 'System'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {(!Array.isArray(filteredExpenses) || filteredExpenses.length === 0) && (
          <div className="text-center py-12">
            <p className="text-gray-500 text-lg">No expenses found</p>
            <p className="text-gray-400">Try adjusting your filters or add new expenses</p>
          </div>
        )}
      </div>

    </div>
  );
};


export default Finance;