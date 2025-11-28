import React, { useEffect, useMemo, useState } from 'react';
import { realApi } from '../api/realApi';
import { useAuth } from '../contexts/AuthContext';

const SummaryCard = ({ title, value, color, icon }) => (
  <div className={`flex items-center gap-3 rounded-lg p-4 text-white`} style={{ backgroundColor: color }}>
    <div className="p-2 bg-white/20 rounded text-2xl">
      {icon}
    </div>
    <div>
      <div className="text-sm opacity-90">{title}</div>
      <div className="text-2xl font-bold">{value}</div>
    </div>
  </div>
);

const Customers = () => {
  const { user } = useAuth();
  const [customers, setCustomers] = useState([]);
  const [selectedCustomerId, setSelectedCustomerId] = useState('');
  const [summary, setSummary] = useState({ debit: 0, credit: 0, balance: 0 });
  const [transactions, setTransactions] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [showAdd, setShowAdd] = useState(false);
  const [newCustomer, setNewCustomer] = useState({ name: '', phone: '', email: '' });

  const [page, setPage] = useState(1);
  const pageSize = 10;

  const refreshCustomers = async () => {
    try {
      const res = await realApi.getCustomers();
      const list = realApi.extractData(res)?.customers || realApi.extractData(res) || res.data || [];
      setCustomers(Array.isArray(list) ? list : []);
      if (!selectedCustomerId && Array.isArray(list) && list.length) {
        setSelectedCustomerId(list[0]._id);
      }
    } catch (e) {
      console.error('Load customers error:', e);
    }
  };

  useEffect(() => {
    refreshCustomers();
  }, []);

  const saveNewCustomer = async () => {
    if (!newCustomer.name || !newCustomer.phone) {
      alert('Name and phone are required');
      return;
    }
    try {
      const res = await realApi.createCustomer(newCustomer);
      const created = res.data || realApi.extractData(res);
      setShowAdd(false);
      setNewCustomer({ name: '', phone: '', email: '' });
      await refreshCustomers();
      if (created?._id) setSelectedCustomerId(created._id);
      alert('Customer added');
    } catch (e) {
      console.error('Create customer error:', e);
      alert('Failed to add customer');
    }
  };

  useEffect(() => {
    if (!selectedCustomerId) return;
    const loadLedger = async () => {
      try {
        setLoading(true);
        setError('');
        const ledgerRes = await realApi.getCustomerLedger(selectedCustomerId);

        const tx = ledgerRes.data || realApi.extractData(ledgerRes) || [];
        const txSorted = Array.isArray(tx) ? tx.sort((a, b) => new Date(b.date || b.createdAt) - new Date(a.date || a.createdAt)) : [];
        
        // Calculate running balances
        let runningBalance = 0;
        const txWithBalance = txSorted.map(t => {
          if (t.type === 'credit') {
            runningBalance += t.amount || 0;
          } else {
            runningBalance -= t.amount || 0;
          }
          return {
            ...t,
            balance: runningBalance,
            reference: t.reference || t.orderNumber || `INV-${t._id?.slice(-4)?.toUpperCase() || '0000'}`,
            remarks: t.description || t.remarks || '',
            advance: t.advance || 0,
          };
        });
        
        setTransactions(txWithBalance);

        // Calculate summary from transactions
        const totalDebit = txSorted.filter(t => t.type === 'debit').reduce((sum, t) => sum + (t.amount || 0), 0);
        const totalCredit = txSorted.filter(t => t.type === 'credit').reduce((sum, t) => sum + (t.amount || 0), 0);
        const currentBalance = runningBalance;
        
        setSummary({
          debit: totalDebit,
          credit: totalCredit,
          balance: currentBalance,
        });
      } catch (e) {
        console.error('Load ledger error:', e);
        setError('Failed to load ledger');
        setTransactions([]);
      } finally {
        setLoading(false);
      }
    };
    loadLedger();
  }, [selectedCustomerId]);

  const pagedTransactions = useMemo(() => {
    const start = (page - 1) * pageSize;
    return transactions.slice(start, start + pageSize);
  }, [transactions, page]);

  const totalPages = Math.max(1, Math.ceil(transactions.length / pageSize));

  const formatDateTime = (value) => {
    const d = new Date(value);
    if (isNaN(d.getTime())) return 'Invalid Date';
    return d.toLocaleString('en-US', { 
      month: 'numeric',
      day: 'numeric',
      year: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
      hour12: true
    });
  };

  const formatAmount = (n) => (typeof n === 'number' ? n.toFixed(2) : '0.00');

  if (loading && transactions.length === 0) {
    return (
      <div className="flex justify-center items-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-500"></div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 p-4">
      <div className="space-y-6">
        {/* Header */}
        <div className="text-center">
          <h1 className="text-3xl font-bold text-gray-900">Hyper POS System</h1>
          <p className="text-gray-600 mt-1">Customer Ledger</p>
        </div>

        {/* Customer Selector */}
        <div className="bg-white p-4 rounded-lg shadow space-y-3">
          <div className="flex items-center gap-3 justify-between">
            <div className="flex items-center gap-3">
              <label className="text-sm font-medium text-gray-700">Customer</label>
              <select
                value={selectedCustomerId}
                onChange={(e) => { setSelectedCustomerId(e.target.value); setPage(1); }}
                className="border border-gray-300 rounded-lg px-3 py-2 min-w-[200px]"
              >
                {customers.length === 0 && (
                  <option value="">No customers available</option>
                )}
                {customers.map(c => (
                  <option key={c._id} value={c._id}>{c.name}</option>
                ))}
              </select>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={() => setShowAdd(s => !s)}
                className="bg-blue-600 hover:bg-blue-700 text-white px-3 py-2 rounded-lg text-sm"
              >
                New Customer
              </button>
              <div className="text-sm text-gray-600">Real Time: {new Date().toLocaleString()}</div>
            </div>
          </div>

          {showAdd && (
            <div className="grid grid-cols-1 md:grid-cols-4 gap-3 border-t pt-3">
              <input
                type="text"
                placeholder="Name"
                value={newCustomer.name}
                onChange={(e) => setNewCustomer(prev => ({ ...prev, name: e.target.value }))}
                className="border border-gray-300 rounded-lg px-3 py-2"
              />
              <input
                type="text"
                placeholder="Phone"
                value={newCustomer.phone}
                onChange={(e) => setNewCustomer(prev => ({ ...prev, phone: e.target.value }))}
                className="border border-gray-300 rounded-lg px-3 py-2"
              />
              <input
                type="email"
                placeholder="Email (optional)"
                value={newCustomer.email}
                onChange={(e) => setNewCustomer(prev => ({ ...prev, email: e.target.value }))}
                className="border border-gray-300 rounded-lg px-3 py-2"
              />
              <div className="flex gap-2">
                <button
                  onClick={saveNewCustomer}
                  className="bg-green-600 hover:bg-green-700 text-white px-3 py-2 rounded-lg text-sm"
                >
                  Save
                </button>
                <button
                  onClick={() => { setShowAdd(false); setNewCustomer({ name: '', phone: '', email: '' }); }}
                  className="border border-gray-300 px-3 py-2 rounded-lg text-sm"
                >
                  Cancel
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Summary Cards */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <SummaryCard title="Debit" value={`$${formatAmount(summary.debit)}`} color="#2563eb" icon="↑" />
          <SummaryCard title="Credit" value={`$${formatAmount(summary.credit)}`} color="#16a34a" icon="↓" />
          <SummaryCard title="Balance" value={`$${formatAmount(Math.abs(summary.balance))}`} color="#ec4899" icon="=" />
          <SummaryCard title="Account Debit" value={`$${formatAmount(summary.balance < 0 ? Math.abs(summary.balance) : 0)}`} color="#14b8a6" icon="💵" />
        </div>

        {/* Transactions Table */}
        <div className="bg-white rounded-lg shadow border border-gray-200">
          <div className="overflow-x-auto">
            <table className="min-w-full">
              <thead className="bg-gray-50 border-b border-gray-200">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-semibold text-gray-700 uppercase">Date</th>
                  <th className="px-6 py-3 text-left text-xs font-semibold text-gray-700 uppercase">Reference</th>
                  <th className="px-6 py-3 text-left text-xs font-semibold text-gray-700 uppercase">Debit Amount</th>
                  <th className="px-6 py-3 text-left text-xs font-semibold text-gray-700 uppercase">Credit Amount</th>
                  <th className="px-6 py-3 text-left text-xs font-semibold text-gray-700 uppercase">Balance</th>
                  <th className="px-6 py-3 text-left text-xs font-semibold text-gray-700 uppercase">Advance</th>
                  <th className="px-6 py-3 text-left text-xs font-semibold text-gray-700 uppercase">Remarks</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200">
                {pagedTransactions.map(t => (
                  <tr key={t._id} className="hover:bg-gray-50">
                    <td className="px-6 py-4 text-sm text-gray-800">{formatDateTime(t.date || t.createdAt)}</td>
                    <td className="px-6 py-4 text-sm font-medium text-gray-900">{t.reference}</td>
                    <td className="px-6 py-4 text-sm font-semibold text-red-600">
                      {t.type === 'debit' ? `$${formatAmount(t.amount)}` : ''}
                    </td>
                    <td className="px-6 py-4 text-sm font-semibold text-green-600">
                      {t.type === 'credit' ? `$${formatAmount(t.amount)}` : ''}
                    </td>
                    <td className="px-6 py-4 text-sm font-semibold text-gray-800">
                      ${formatAmount(Math.abs(t.balance || 0))} 
                      <span className="text-xs font-normal ml-1 text-gray-500">
                        {t.balance > 0 ? 'Receivable' : t.balance < 0 ? 'Payable' : ''}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-sm text-gray-800">{formatAmount(t.advance || 0)}</td>
                    <td className="px-6 py-4 text-sm text-gray-600">{t.remarks || ''}</td>
                  </tr>
                ))}
                {pagedTransactions.length === 0 && (
                  <tr>
                    <td className="px-6 py-12 text-center text-gray-500" colSpan={7}>
                      {loading ? 'Loading...' : 'No transactions found'}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          {/* Pagination */}
          <div className="flex items-center justify-end gap-3 p-4 border-t border-gray-200">
            <div className="text-sm text-gray-700 mr-auto">Total Records: {transactions.length}</div>
            <button 
              onClick={() => setPage(Math.max(1, page - 1))} 
              disabled={page === 1} 
              className="px-3 py-1 border border-gray-300 rounded text-sm disabled:opacity-50 disabled:cursor-not-allowed hover:bg-gray-50"
            >
              Previous
            </button>
            <div className="text-sm text-gray-700">{page}/{totalPages}</div>
            <button 
              onClick={() => setPage(Math.min(totalPages, page + 1))} 
              disabled={page === totalPages} 
              className="px-3 py-1 border border-gray-300 rounded text-sm disabled:opacity-50 disabled:cursor-not-allowed hover:bg-gray-50"
            >
              Next
            </button>
            <button 
              onClick={() => setPage(totalPages)} 
              className="px-3 py-1 border border-gray-300 rounded text-sm hover:bg-gray-50"
            >
              Last
            </button>
          </div>
        </div>

        {error && (
          <div className="p-4 bg-yellow-100 text-yellow-800 rounded-lg border border-yellow-300">
            {error}
          </div>
        )}

        <div className="text-xs text-gray-500 text-center">Generated: {new Date().toLocaleString()}</div>
      </div>
    </div>
  );
};

export default Customers;
