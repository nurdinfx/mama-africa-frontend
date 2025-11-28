import React, { useEffect, useMemo, useState } from 'react';
import { ArrowUp, ArrowDown, Equal, Banknote } from 'lucide-react';
import { realApi } from '../api/realApi';
import { useAuth } from '../contexts/AuthContext';

const SummaryCard = ({ title, value, color, icon: Icon }) => (
  <div className={`flex items-center gap-3 rounded-lg p-4 text-white`} style={{ backgroundColor: color }}>
    <div className="p-2 bg-white/20 rounded">
      <Icon size={22} />
    </div>
    <div>
      <div className="text-sm opacity-90">{title}</div>
      <div className="text-2xl font-bold">{value}</div>
    </div>
  </div>
);

const CustomerLedger = () => {
  const { user } = useAuth();
  const [customers, setCustomers] = useState([]);
  const [selectedCustomerId, setSelectedCustomerId] = useState('');
  const [summary, setSummary] = useState({ debit: 0, credit: 0, balance: 0 });
  const [transactions, setTransactions] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const [page, setPage] = useState(1);
  const pageSize = 10;

  useEffect(() => {
    const loadCustomers = async () => {
      try {
        const res = await realApi.getCustomers();
        const list = realApi.extractData(res)?.customers || realApi.extractData(res) || res.data || [];
        setCustomers(Array.isArray(list) ? list : []);
        const first = Array.isArray(list) && list.length ? list[0] : null;
        if (first) setSelectedCustomerId(first._id);
      } catch (e) {
        console.error('Load customers error:', e);
      }
    };
    loadCustomers();
  }, []);

  useEffect(() => {
    if (!selectedCustomerId) return;
    const loadLedger = async () => {
      try {
        setLoading(true);
        setError('');
        const [ledgerRes, summaryRes] = await Promise.all([
          realApi.getCustomerLedger(selectedCustomerId),
          realApi.getCustomerSummary(selectedCustomerId)
        ]);

        const tx = ledgerRes.data || realApi.extractData(ledgerRes) || [];
        const txSorted = Array.isArray(tx) ? tx.sort((a, b) => new Date(b.date || b.createdAt) - new Date(a.date || a.createdAt)) : [];
        setTransactions(txSorted.map(t => ({
          ...t,
          reference: t.reference || t.orderNumber || t._id?.slice(-6) || 'REF',
          remarks: t.description || '',
          advance: t.advance || 0,
        })));

        const s = realApi.extractData(summaryRes) || summaryRes.data || {};
        setSummary({
          debit: s.totalDebit || 0,
          credit: s.totalCredit || 0,
          balance: s.currentBalance || 0,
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
    return d.toLocaleString('en-US', { hour12: true });
  };

  const formatAmount = (n) => (typeof n === 'number' ? n.toFixed(2) : '0.00');

  return (
    <div className="space-y-6">
      <div className="text-center">
        <h1 className="text-3xl font-bold">Hyper POS System</h1>
        <p className="text-gray-600">Customer Ledger</p>
      </div>

      <div className="flex justify-between items-center">
        <div className="flex items-center gap-3">
          <label className="text-sm text-gray-700">Customer</label>
          <select
            value={selectedCustomerId}
            onChange={(e) => { setSelectedCustomerId(e.target.value); setPage(1); }}
            className="border rounded px-3 py-2"
          >
            {customers.map(c => (
              <option key={c._id} value={c._id}>{c.name}</option>
            ))}
          </select>
        </div>
        <div className="text-sm text-gray-600">Real Time: {new Date().toLocaleString()}</div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <SummaryCard title="Debit" value={formatAmount(summary.debit)} color="#2563eb" icon={ArrowUp} />
        <SummaryCard title="Credit" value={formatAmount(summary.credit)} color="#16a34a" icon={ArrowDown} />
        <SummaryCard title="Balance" value={formatAmount(Math.abs(summary.balance))} color="#ec4899" icon={Equal} />
        <SummaryCard title="Account Debit" value={formatAmount(summary.balance < 0 ? Math.abs(summary.balance) : 0)} color="#14b8a6" icon={Banknote} />
      </div>

      <div className="bg-white rounded-lg shadow border">
        <div className="overflow-x-auto">
          <table className="min-w-full">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-4 py-3 text-left text-sm font-semibold text-gray-700">Date</th>
                <th className="px-4 py-3 text-left text-sm font-semibold text-gray-700">Reference</th>
                <th className="px-4 py-3 text-left text-sm font-semibold text-gray-700">Debit Amount</th>
                <th className="px-4 py-3 text-left text-sm font-semibold text-gray-700">Credit Amount</th>
                <th className="px-4 py-3 text-left text-sm font-semibold text-gray-700">Balance</th>
                <th className="px-4 py-3 text-left text-sm font-semibold text-gray-700">Advance</th>
                <th className="px-4 py-3 text-left text-sm font-semibold text-gray-700">Remarks</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {pagedTransactions.map(t => (
                <tr key={t._id} className="hover:bg-gray-50">
                  <td className="px-4 py-3 text-sm text-gray-800">{formatDateTime(t.date || t.createdAt)}</td>
                  <td className="px-4 py-3 text-sm text-gray-800">{t.reference}</td>
                  <td className="px-4 py-3 text-sm font-medium text-red-600">{t.type === 'debit' ? formatAmount(t.amount) : ''}</td>
                  <td className="px-4 py-3 text-sm font-medium text-green-600">{t.type === 'credit' ? formatAmount(t.amount) : ''}</td>
                  <td className="px-4 py-3 text-sm text-gray-800">{formatAmount(Math.abs(t.balance || 0))} Receivable</td>
                  <td className="px-4 py-3 text-sm text-gray-800">{formatAmount(t.advance || 0)}</td>
                  <td className="px-4 py-3 text-sm text-gray-600">{t.remarks || ''}</td>
                </tr>
              ))}
              {pagedTransactions.length === 0 && (
                <tr>
                  <td className="px-4 py-6 text-center text-gray-500" colSpan={7}>
                    {loading ? 'Loading...' : 'No transactions found'}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        <div className="flex items-center justify-end gap-3 p-4 border-t">
          <div className="text-sm text-gray-600 mr-auto">Total Records: {transactions.length}</div>
          <button onClick={() => setPage(Math.max(1, page - 1))} disabled={page === 1} className="px-3 py-1 border rounded disabled:opacity-50">Previous</button>
          <button onClick={() => setPage(Math.min(totalPages, page + 1))} disabled={page === totalPages} className="px-3 py-1 border rounded disabled:opacity-50">Next</button>
          <button onClick={() => setPage(totalPages)} className="px-3 py-1 border rounded">Last</button>
          <div className="text-sm">{page}/{totalPages}</div>
        </div>
      </div>

      {error && (
        <div className="p-2 bg-yellow-100 text-yellow-800 rounded">{error}</div>
      )}

      <div className="text-xs text-gray-500">Generated: {new Date().toLocaleString()}</div>
    </div>
  );
};

export default CustomerLedger;

