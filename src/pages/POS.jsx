// src/pages/POS.jsx
import React, { useState, useEffect } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { realApi, demoLocalAPI, shouldUseDemoData } from '../api/realApi';

const POS = () => {
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [tables, setTables] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [settings, setSettings] = useState(null);
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [cart, setCart] = useState([]);
  const [loading, setLoading] = useState(true);
  const [settingsLoading, setSettingsLoading] = useState(true);
  const [selectedTable, setSelectedTable] = useState(null);
  const [selectedCustomer, setSelectedCustomer] = useState(null);
  const [orderType, setOrderType] = useState('dine-in');
  const [customer, setCustomer] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('cash');

  const { user } = useAuth();

  useEffect(() => {
    loadPOSData();
    loadSettings();
  }, []);

  const loadPOSData = async () => {
    try {
      setLoading(true);
      
      // Try to load from real API first
      try {
        const [productsResponse, categoriesResponse, tablesResponse, customersResponse] = await Promise.all([
          realApi.getProducts(),
          realApi.getCategories(),
          realApi.getAvailableTables(),
          realApi.getCustomers()
        ]);

        if (productsResponse.success) {
          const productsData = realApi.extractData(productsResponse) || [];
          setProducts(productsData);
        }
        if (categoriesResponse.success) {
          const categoriesData = realApi.extractData(categoriesResponse) || [];
          setCategories(categoriesData);
        }
        if (tablesResponse.success) {
          const tablesData = realApi.extractData(tablesResponse) || [];
          setTables(tablesData);
        }
        if (customersResponse.success) {
          const customersData = realApi.extractData(customersResponse) || [];
          setCustomers(customersData);
        }
        
      } catch (error) {
        console.log('Real API failed, using demo data:', error);
        
        // Fallback to demo data
        const [demoProducts, demoTables, demoCustomers] = await Promise.all([
          demoLocalAPI.getDemoProducts(),
          demoLocalAPI.getDemoTables(),
          demoLocalAPI.getDemoCustomers()
        ]);
        
        if (demoProducts.success) setProducts(demoProducts.data || []);
        if (demoTables.success) setTables(demoTables.data || []);
        if (demoCustomers.success) setCustomers(demoCustomers.data || []);
        
        // Use default categories for demo
        setCategories(['Main Course', 'Salads', 'Sides', 'Beverages', 'Desserts']);
      }
      
    } catch (error) {
      console.error('Error loading POS data:', error);
    } finally {
      setLoading(false);
    }
  };

  const loadSettings = async () => {
    try {
      setSettingsLoading(true);
      
      // Try to load settings from real API
      try {
        const response = await realApi.getSettings();
        if (response.success) {
          const settingsData = realApi.extractData(response);
          if (settingsData) {
            setSettings(settingsData);
          }
        }
      } catch (error) {
        console.log('Real settings API failed, using demo settings:', error);
        
        // Fallback to demo settings
        const demoResponse = await demoLocalAPI.getDemoSettings();
        if (demoResponse.success) {
          setSettings(demoResponse.data);
        }
      }
    } catch (error) {
      console.error('Error loading settings:', error);
    } finally {
      setSettingsLoading(false);
    }
  };

  // FIXED: Proper image URL handling
  const getProductImageUrl = (product) => {
    if (!product.image) {
      return 'https://via.placeholder.com/200x200?text=No+Image';
    }
    
    // If it's already a full URL (starts with http), use it directly
    if (product.image.startsWith('http')) {
      return product.image;
    }
    
    // If it's a relative path (starts with /uploads), construct full URL
    if (product.image.startsWith('/uploads')) {
      return `http://localhost:5000${product.image}`;
    }
    
    // If it's just a filename, construct the full path
    return `http://localhost:5000/uploads/products/${product.image}`;
  };

  const filteredProducts = selectedCategory === 'All' 
    ? products 
    : products.filter(product => product.category === selectedCategory);

  const addToCart = (product) => {
    // Check if product has sufficient stock
    if (product.stock !== undefined && product.stock <= 0) {
      alert('This product is out of stock');
      return;
    }

    setCart(prevCart => {
      const existingItem = prevCart.find(item => item._id === product._id);
      
      if (existingItem) {
        // Check if adding more than available stock
        if (product.stock !== undefined && (existingItem.quantity + 1) > product.stock) {
          alert(`Only ${product.stock} items available in stock`);
          return prevCart;
        }
        
        return prevCart.map(item =>
          item._id === product._id
            ? { ...item, quantity: item.quantity + 1 }
            : item
        );
      } else {
        return [...prevCart, { 
          ...product, 
          quantity: 1,
          addedAt: new Date().toISOString()
        }];
      }
    });
  };

  const updateQuantity = (productId, newQuantity) => {
    if (newQuantity < 1) {
      removeFromCart(productId);
      return;
    }
    
    const product = cart.find(item => item._id === productId);
    if (product && product.stock !== undefined && newQuantity > product.stock) {
      alert(`Only ${product.stock} items available in stock`);
      return;
    }
    
    setCart(prevCart =>
      prevCart.map(item =>
        item._id === productId
          ? { ...item, quantity: newQuantity }
          : item
      )
    );
  };

  const removeFromCart = (productId) => {
    setCart(prevCart => prevCart.filter(item => item._id !== productId));
  };

  // Calculate amounts based on settings
  const getCartTotal = () => {
    return cart.reduce((total, item) => total + (item.price * item.quantity), 0);
  };

  const getTaxAmount = () => {
    const taxRate = settings?.taxRate || 5; // Changed to 5% as per receipt
    return getCartTotal() * (taxRate / 100);
  };

  const getGrandTotal = () => {
    return getCartTotal() + getTaxAmount();
  };

  const getCurrencySymbol = () => {
    const currency = settings?.currency || 'USD';
    const symbols = {
      'USD': '$',
      'EUR': '€',
      'GBP': '£',
      'CAD': 'C$',
      'AUD': 'A$'
    };
    return symbols[currency] || '$';
  };

  const handleCheckout = async () => {
    if (cart.length === 0) {
      alert('Cart is empty');
      return;
    }

    if (orderType === 'dine-in' && !selectedTable) {
      alert('Please select a table for dine-in orders');
      return;
    }

    try {
      const orderData = {
        items: cart.map(item => ({
          product: item._id,
          quantity: item.quantity,
          price: item.price,
          name: item.name
        })),
        orderType: orderType,
        paymentMethod: paymentMethod,
        table: selectedTable,
        customer: selectedCustomer,
        customerName: selectedCustomer ? 
          customers.find(c => c._id === selectedCustomer)?.name : 
          customer || 'Walking Customer',
        totalAmount: getCartTotal(),
        taxAmount: getTaxAmount(),
        finalTotal: getGrandTotal(),
        orderDate: new Date().toISOString(),
        taxRate: settings?.taxRate || 5,
        currency: settings?.currency || 'USD'
      };

      // Try real API first
      try {
        const response = await realApi.createOrder(orderData);
        if (response.success) {
          alert('Order created successfully!');
          setCart([]);
          setSelectedTable(null);
          setSelectedCustomer(null);
          setCustomer('');
        }
      } catch (error) {
        // Fallback to demo
        console.log('Real API failed, using demo order creation');
        const demoResponse = await demoLocalAPI.createDemoOrder(orderData);
        if (demoResponse.success) {
          alert('Demo order created successfully!');
          setCart([]);
          setSelectedTable(null);
          setSelectedCustomer(null);
          setCustomer('');
        }
      }
    } catch (error) {
      console.error('Checkout error:', error);
      alert('Error creating order: ' + (error.message || 'Unknown error'));
    }
  };

  const printReceipt = async () => {
    if (cart.length === 0) {
      alert('Cart is empty');
      return;
    }

    if (orderType === 'dine-in' && !selectedTable) {
      alert('Please select a table for dine-in orders');
      return;
    }

    try {
      const orderData = {
        items: cart.map(item => ({
          product: item._id,
          quantity: item.quantity,
          price: item.price,
          name: item.name
        })),
        orderType: orderType,
        paymentMethod: paymentMethod,
        table: selectedTable,
        customer: selectedCustomer,
        customerName: selectedCustomer ? 
          customers.find(c => c._id === selectedCustomer)?.name : 
          customer || 'Walking Customer',
        totalAmount: getCartTotal(),
        taxAmount: getTaxAmount(),
        finalTotal: getGrandTotal(),
        orderDate: new Date().toISOString(),
        status: 'pending',
        taxRate: settings?.taxRate || 5,
        currency: settings?.currency || 'USD'
      };

      // Save order when printing receipt
      try {
        const response = await realApi.createOrder(orderData);
        if (response.success) {
          console.log('Order saved for receipt printing');
        }
      } catch (error) {
        // Fallback to demo
        console.log('Real API failed, using demo order creation for receipt');
        const demoResponse = await demoLocalAPI.createDemoOrder(orderData);
        if (demoResponse.success) {
          console.log('Demo order saved for receipt printing');
        }
      }

      // Generate and print receipt
      const receiptContent = generateReceiptContent(orderData);
      const printWindow = window.open('', '_blank', 'width=300,height=600');
      
      printWindow.document.write(`
        <!DOCTYPE html>
        <html>
          <head>
            <title>Restaurant Receipt</title>
            <style>
              body { 
                font-family: 'Courier New', monospace; 
                font-size: 12px; 
                margin: 0; 
                padding: 10px; 
                width: 280px;
              }
              .receipt { 
                padding: 10px; 
                background: white;
              }
              .header { 
                text-align: center; 
                margin-bottom: 10px; 
                border-bottom: 1px dashed #000; 
                padding-bottom: 8px;
              }
              .restaurant-name { 
                font-size: 14px; 
                font-weight: bold; 
                margin-bottom: 5px;
              }
              .payment-methods {
                text-align: center;
                font-size: 10px;
                margin-bottom: 8px;
                line-height: 1.2;
              }
              .order-info { 
                margin-bottom: 8px; 
                font-size: 10px;
                line-height: 1.3;
              }
              .items { 
                margin: 8px 0; 
                border-bottom: 1px dashed #000; 
                padding-bottom: 8px;
              }
              .item-header {
                display: flex;
                justify-content: space-between;
                font-weight: bold;
                margin-bottom: 5px;
                font-size: 10px;
              }
              .item-row { 
                display: flex; 
                justify-content: space-between; 
                margin-bottom: 2px;
                font-size: 10px;
              }
              .item-name { 
                flex: 3; 
              }
              .item-quantity { 
                flex: 1; 
                text-align: center;
              }
              .item-price { 
                flex: 1; 
                text-align: right;
              }
              .totals { 
                margin: 8px 0; 
                border-bottom: 1px dashed #000; 
                padding-bottom: 8px;
              }
              .total-row { 
                display: flex; 
                justify-content: space-between; 
                margin-bottom: 2px;
                font-size: 10px;
              }
              .grand-total { 
                font-weight: bold; 
                font-size: 12px;
              }
              .footer { 
                text-align: center; 
                margin-top: 10px; 
                font-size: 10px;
                line-height: 1.2;
              }
              .thank-you { 
                font-weight: bold; 
                margin-top: 8px;
              }
            </style>
          </head>
          <body>
            ${receiptContent}
          </body>
        </html>
      `);
      
      printWindow.document.close();
      printWindow.focus();
      printWindow.print();
      printWindow.close();

    } catch (error) {
      console.error('Print receipt error:', error);
      alert('Error printing receipt: ' + (error.message || 'Unknown error'));
    }
  };

  const generateReceiptContent = (orderData) => {
    // Format date as DD/MM/YYYY HH:mm like in the receipt
    const now = new Date();
    const formattedDate = `${String(now.getDate()).padStart(2, '0')}/${String(now.getMonth() + 1).padStart(2, '0')}/${now.getFullYear()}  ${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
    
    const selectedTableData = tables.find(t => t._id === selectedTable);
    const selectedCustomerData = customers.find(c => c._id === selectedCustomer);
    
    // Use settings data for restaurant information or defaults from receipt
    const restaurantName = settings?.restaurantName || 'Manma Africa Restaurant';
    const receiptNumber = Math.floor(Math.random() * 10000).toString().padStart(4, '0');
    const serverName = user?.name || 'kamli';

    return `
      <div class="receipt">
        <div class="header">
          <div class="restaurant-name">${restaurantName}</div>
          <div class="payment-methods">
            ZAAD: 515735 - SAHAL: 523080-<br>
            E-DAHAB: 742298 - MYCash: 931539
          </div>
        </div>
        
        <div class="order-info">
          <div><strong>Receipt Number:</strong> ${receiptNumber}</div>
          <div><strong>Served By :</strong> ${serverName}</div>
          <div><strong>Customer :</strong> ${selectedCustomerData ? selectedCustomerData.name : (customer || 'Walking Customer')}</div>
          <div><strong>Date :</strong> ${formattedDate}</div>
        </div>
        
        <div class="items">
          <div class="item-header">
            <div class="item-name">Item:</div>
            <div class="item-quantity">No.</div>
            <div class="item-price">Price:</div>
            <div class="item-price">Total</div>
          </div>
          ${cart.map(item => `
            <div class="item-row">
              <div class="item-name">${item.name}</div>
              <div class="item-quantity">${item.quantity}</div>
              <div class="item-price">${item.price}</div>
              <div class="item-price">${(item.price * item.quantity).toFixed(1)}</div>
            </div>
          `).join('')}
        </div>
        
        <div class="totals">
          <div class="total-row">
            <div>Vat @ 5 %</div>
            <div>${getTaxAmount().toFixed(2)}</div>
          </div>
          <div class="total-row">
            <div>Paid Amount</div>
            <div></div>
          </div>
          <div class="total-row grand-total">
            <div>Total :</div>
            <div>${getGrandTotal().toFixed(2)}</div>
          </div>
          <div class="total-row">
            <div>Total L/Currency :</div>
            <div>0</div>
          </div>
        </div>
        
        <div class="footer">
          <div>Thank you for visiting us</div>
          <div>powered by Hudi-somProjects</div>
        </div>
      </div>
    `;
  };

  const clearCart = () => {
    setCart([]);
    setSelectedTable(null);
    setSelectedCustomer(null);
    setCustomer('');
  };

  if (loading || settingsLoading) {
    return (
      <div className="flex justify-center items-center h-64">
        <div className="text-lg">Loading POS...</div>
      </div>
    );
  }

  const currencySymbol = getCurrencySymbol();

  return (
    <div className="flex h-screen bg-gray-100">
      {/* Products Section */}
      <div className="flex-1 p-6 overflow-hidden flex flex-col">
        <h1 className="text-2xl font-bold mb-6">Point of Sale</h1>
        
        {/* Restaurant Info from Settings */}
        {settings && (
          <div className="mb-4 p-3 bg-blue-50 rounded-lg">
            <h2 className="font-semibold text-blue-800">{settings.restaurantName}</h2>
            {settings.address && (
              <p className="text-sm text-blue-600">{settings.address}</p>
            )}
          </div>
        )}
        
        {/* Order Type Selection */}
        <div className="mb-6">
          <h3 className="text-lg font-semibold mb-2">Order Type:</h3>
          <div className="flex gap-2">
            {['dine-in', 'takeaway', 'delivery'].map(type => (
              <button
                key={type}
                onClick={() => setOrderType(type)}
                className={`px-4 py-2 rounded-lg capitalize ${
                  orderType === type 
                    ? 'bg-blue-600 text-white' 
                    : 'bg-white text-gray-700 border'
                }`}
              >
                {type}
              </button>
            ))}
          </div>
        </div>

        {/* Table Selection for Dine-in */}
        {orderType === 'dine-in' && (
          <div className="mb-6">
            <h3 className="text-lg font-semibold mb-2">Select Table:</h3>
            <select
              value={selectedTable || ''}
              onChange={(e) => setSelectedTable(e.target.value || null)}
              className="w-full max-w-md border border-gray-300 rounded-lg px-3 py-2"
            >
              <option value="">Select a table</option>
              {tables.map(table => (
                <option 
                  key={table._id} 
                  value={table._id}
                  disabled={table.status !== 'available'}
                >
                  {table.number || `Table ${table._id}`} 
                  {table.status !== 'available' ? ' (Occupied)' : ''}
                </option>
              ))}
            </select>
          </div>
        )}

        {/* Customer Selection */}
        <div className="mb-6">
          <h3 className="text-lg font-semibold mb-2">Customer:</h3>
          <select
            value={selectedCustomer || ''}
            onChange={(e) => setSelectedCustomer(e.target.value || null)}
            className="w-full max-w-md border border-gray-300 rounded-lg px-3 py-2 mb-2"
          >
            <option value="">Select a customer</option>
            {customers.map(customer => (
              <option key={customer._id} value={customer._id}>
                {customer.name} {customer.phone ? `- ${customer.phone}` : ''}
              </option>
            ))}
          </select>
          <input
            type="text"
            placeholder="Or enter customer name"
            value={customer}
            onChange={(e) => setCustomer(e.target.value)}
            className="w-full max-w-md border border-gray-300 rounded-lg px-3 py-2"
          />
        </div>
        
        {/* Categories */}
        <div className="flex gap-2 mb-6 overflow-x-auto">
          <button
            onClick={() => setSelectedCategory('All')}
            className={`px-4 py-2 rounded-lg ${
              selectedCategory === 'All' 
                ? 'bg-blue-600 text-white' 
                : 'bg-white text-gray-700 border'
            }`}
          >
            All
          </button>
          {categories.map(category => (
            <button
              key={category}
              onClick={() => setSelectedCategory(category)}
              className={`px-4 py-2 rounded-lg whitespace-nowrap ${
                selectedCategory === category 
                  ? 'bg-blue-600 text-white' 
                  : 'bg-white text-gray-700 border'
              }`}
            >
              {category}
            </button>
          ))}
        </div>

        {/* Products Grid */}
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 overflow-y-auto flex-1">
          {filteredProducts.map(product => (
            <div
              key={product._id}
              onClick={() => addToCart(product)}
              className="bg-white p-4 rounded-lg shadow-md cursor-pointer hover:shadow-lg transition-shadow"
            >
              <div className="h-32 bg-gray-200 rounded-md mb-2 flex items-center justify-center overflow-hidden">
                <img 
                  src={getProductImageUrl(product)} 
                  alt={product.name} 
                  className="h-full w-full object-cover rounded-md"
                  onError={(e) => {
                    e.target.src = 'https://via.placeholder.com/200x200?text=Image+Error';
                    e.target.onerror = null; // Prevent infinite loop
                  }}
                />
              </div>
              <h3 className="font-semibold text-gray-800">{product.name}</h3>
              <p className="text-gray-600 text-sm">{product.category}</p>
              <p className="text-green-600 font-bold">{currencySymbol}{typeof product.price === 'number' ? product.price.toFixed(2) : '0.00'}</p>
              {product.stock !== undefined && (
                <p className={`text-xs ${product.stock < 10 ? 'text-red-500' : 'text-gray-500'}`}>
                  Stock: {product.stock}
                </p>
              )}
            </div>
          ))}
        </div>

        {filteredProducts.length === 0 && (
          <div className="text-center py-8 text-gray-500">
            No products found in this category
          </div>
        )}
      </div>

      {/* Cart Section */}
      <div className="w-96 bg-white border-l p-6 flex flex-col">
        <h2 className="text-xl font-bold mb-4">Order Cart</h2>
        
        {/* Order Summary */}
        <div className="mb-4 space-y-2">
          {selectedTable && orderType === 'dine-in' && (
            <div className="p-3 bg-blue-50 rounded-lg">
              <p className="text-sm text-blue-800">
                Table: {tables.find(t => t._id === selectedTable)?.number || `Table ${selectedTable}`}
              </p>
            </div>
          )}
          {(selectedCustomer || customer) && (
            <div className="p-3 bg-green-50 rounded-lg">
              <p className="text-sm text-green-800">
                Customer: {selectedCustomer ? 
                  customers.find(c => c._id === selectedCustomer)?.name : 
                  customer}
              </p>
            </div>
          )}
          <div className="p-3 bg-gray-50 rounded-lg">
            <p className="text-sm text-gray-800 capitalize">
              Order Type: {orderType}
            </p>
          </div>
        </div>
        
        <div className="flex-1 overflow-y-auto">
          {cart.length === 0 ? (
            <div className="text-center text-gray-500 py-8">
              Cart is empty
            </div>
          ) : (
            <div className="space-y-3">
              {cart.map(item => (
                <div key={item._id} className="flex justify-between items-center border-b pb-2">
                  <div className="flex-1">
                    <h4 className="font-medium">{item.name}</h4>
                    <p className="text-gray-600">{currencySymbol}{typeof item.price === 'number' ? item.price.toFixed(2) : '0.00'} each</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => updateQuantity(item._id, item.quantity - 1)}
                      className="w-6 h-6 bg-gray-200 rounded flex items-center justify-center hover:bg-gray-300"
                    >
                      -
                    </button>
                    <span className="w-8 text-center">{item.quantity}</span>
                    <button
                      onClick={() => updateQuantity(item._id, item.quantity + 1)}
                      className="w-6 h-6 bg-gray-200 rounded flex items-center justify-center hover:bg-gray-300"
                    >
                      +
                    </button>
                    <button
                      onClick={() => removeFromCart(item._id)}
                      className="ml-2 text-red-500 hover:text-red-700"
                    >
                      ×
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Cart Summary */}
        {cart.length > 0 && (
          <div className="border-t pt-4 mt-4 space-y-3">
            <div className="space-y-2">
              <div className="flex justify-between text-sm">
                <span>Subtotal:</span>
                <span>{currencySymbol}{getCartTotal().toFixed(2)}</span>
              </div>
              <div className="flex justify-between text-sm">
                <span>Tax (5%):</span>
                <span>{currencySymbol}{getTaxAmount().toFixed(2)}</span>
              </div>
              <div className="flex justify-between text-lg font-bold border-t pt-2">
                <span>Total:</span>
                <span>{currencySymbol}{getGrandTotal().toFixed(2)}</span>
              </div>
            </div>

            {/* Payment Method */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Payment Method:
              </label>
              <select
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value)}
                className="w-full border border-gray-300 rounded-lg px-3 py-2"
              >
                <option value="cash">Cash</option>
                <option value="card">Credit Card</option>
                <option value="zaad">ZAAD</option>
                <option value="sahal">SAHAL</option>
                <option value="edahab">E-DAHAB</option>
                <option value="mycash">MYCash</option>
              </select>
            </div>
            
            {orderType === 'dine-in' && !selectedTable && (
              <div className="p-2 bg-yellow-100 rounded text-yellow-800 text-sm">
                Please select a table before checkout
              </div>
            )}
            
            <div className="flex gap-2">
              <button
                onClick={clearCart}
                className="flex-1 bg-gray-500 text-white py-2 rounded-lg font-semibold hover:bg-gray-600 transition-colors"
              >
                Clear
              </button>
              <button
                onClick={printReceipt}
                disabled={orderType === 'dine-in' && !selectedTable}
                className="flex-1 bg-blue-600 text-white py-2 rounded-lg font-semibold hover:bg-blue-700 disabled:bg-gray-400 disabled:cursor-not-allowed transition-colors"
              >
                Print Receipt
              </button>
              <button
                onClick={handleCheckout}
                disabled={orderType === 'dine-in' && !selectedTable}
                className="flex-1 bg-green-600 text-white py-2 rounded-lg font-semibold hover:bg-green-700 disabled:bg-gray-400 disabled:cursor-not-allowed transition-colors"
              >
                Process Order
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default POS;