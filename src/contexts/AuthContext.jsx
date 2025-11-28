import React, { createContext, useState, useContext, useEffect, useRef } from 'react';

const AuthContext = createContext();

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  
  const initializedRef = useRef(false);

  useEffect(() => {
    if (initializedRef.current) {
      return;
    }
    
    initializedRef.current = true;
    
    const initializeAuth = async () => {
      console.log('🔐 Initializing auth...');
      
      try {
        const existingUser = localStorage.getItem('user');
        const existingToken = localStorage.getItem('token');
        
        console.log('📦 Stored user:', existingUser ? 'Found' : 'Not found');
        console.log('📦 Stored token:', existingToken ? 'Found' : 'Not found');
        
        if (existingUser && existingToken) {
          const userData = JSON.parse(existingUser);
          
          if (userData && userData.email && userData.role) {
            if (existingToken.startsWith('demo-')) {
              setUser(userData);
              setIsAuthenticated(true);
              console.log('✅ Demo session restored for:', userData.email);
            } else {
              try {
                const response = await fetch('http://localhost:5000/api/v1/auth/me', {
                  method: 'GET',
                  headers: {
                    'Authorization': `Bearer ${existingToken}`,
                    'Content-Type': 'application/json'
                  }
                });

                if (response.ok) {
                  const result = await response.json();
                  if (result.success) {
                    setUser(result.data);
                    setIsAuthenticated(true);
                    console.log('✅ Real session restored for:', result.data.email);
                  } else {
                    console.warn('❌ Token verification failed');
                    clearAuthData();
                  }
                } else {
                  console.warn('❌ Token verification failed - response not ok');
                  clearAuthData();
                }
              } catch (error) {
                console.warn('❌ Backend unavailable during init, using local session');
                setUser(userData);
                setIsAuthenticated(true);
              }
            }
          } else {
            console.warn('❌ Invalid user data structure');
            clearAuthData();
          }
        } else {
          console.log('🔒 No existing session found');
        }
      } catch (error) {
        console.error('❌ Error initializing auth:', error);
        clearAuthData();
      } finally {
        setLoading(false);
        console.log('✅ Auth initialization completed');
      }
    };

    initializeAuth();
  }, []);

  const clearAuthData = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    setUser(null);
    setIsAuthenticated(false);
  };

  const validateEmail = (email) => {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return emailRegex.test(email);
  };

  const login = async (email, password) => {
    console.log('🔐 Login attempt:', email);
    
    if (isAuthenticated && user && user.email === email) {
      console.log('ℹ️ Already logged in as this user');
      return { 
        success: true, 
        message: 'Already logged in',
        data: { user, token: localStorage.getItem('token') }
      };
    }

    if (!email || !password) {
      return { 
        success: false, 
        message: 'Email and password are required',
        code: 'VALIDATION_ERROR'
      };
    }

    if (!validateEmail(email)) {
      return { 
        success: false, 
        message: 'Please enter a valid email address',
        code: 'INVALID_EMAIL'
      };
    }

    try {
      console.log('🔄 Attempting login with backend...');
      const response = await fetch('http://localhost:5000/api/v1/auth/login', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ email, password })
      });

      if (!response.ok) {
        if (response.status === 401) {
          return {
            success: false,
            message: 'Invalid email or password',
            code: 'INVALID_CREDENTIALS'
          };
        }
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      const result = await response.json();
      console.log('📥 Login response:', result);

      if (result.success) {
        const { user: userData, token } = result.data;
        
        localStorage.setItem('token', token);
        localStorage.setItem('user', JSON.stringify(userData));
        
        setUser(userData);
        setIsAuthenticated(true);
        
        console.log('✅ Login successful for:', userData.email);
        
        return { 
          success: true, 
          message: 'Login successful',
          data: { 
            user: userData, 
            token: token 
          }
        };
      } else {
        return {
          success: false,
          message: result.message || 'Login failed',
          code: result.code
        };
      }
    } catch (error) {
      console.error('❌ Login error:', error);
      return { 
        success: false, 
        message: 'Cannot connect to server. Please check if backend is running.',
        error: error.message,
        code: 'NETWORK_ERROR'
      };
    }
  };

  const register = async (userData) => {
    try {
      console.log('🔄 Attempting registration with backend...');
      const response = await fetch('http://localhost:5000/api/v1/auth/register', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(userData)
      });

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      const result = await response.json();
      console.log('📥 Registration response:', result);

      if (result.success) {
        return {
          success: true,
          message: result.message || 'Registration successful',
          data: result.data
        };
      } else {
        return {
          success: false,
          message: result.message || 'Registration failed',
          code: result.code
        };
      }
    } catch (error) {
      console.error('❌ Registration error:', error);
      return {
        success: false,
        message: 'Cannot connect to server. Please check if backend is running.',
        error: error.message
      };
    }
  };

  const logout = async () => {
    console.log('🚪 Logout called');
    
    try {
      const token = localStorage.getItem('token');
      
      if (token && !token.startsWith('demo-')) {
        try {
          await fetch('http://localhost:5000/api/v1/auth/logout', {
            method: 'POST',
            headers: {
              'Authorization': `Bearer ${token}`,
              'Content-Type': 'application/json'
            }
          });
        } catch (error) {
          console.warn('Backend logout failed, but clearing local session');
        }
      }

      clearAuthData();
      console.log('✅ Logout successful');
      
      return { 
        success: true, 
        message: 'Logout successful' 
      };
    } catch (error) {
      console.error('❌ Logout error:', error);
      return { 
        success: false, 
        message: 'Logout failed',
        error: error.message 
      };
    }
  };

  const switchToDemo = async (role = 'admin') => {
    console.log('🔄 Switching to demo role:', role);
    
    const validRoles = ['admin', 'manager', 'cashier', 'chef', 'waiter'];
    if (!validRoles.includes(role)) {
      return { 
        success: false, 
        message: 'Invalid role',
        code: 'INVALID_ROLE'
      };
    }

    if (user && user.role === role && user.isDemo) {
      return { 
        success: true, 
        message: 'Already in this role',
        data: { user, token: localStorage.getItem('token') }
      };
    }

    // FIXED: Use correct demo passwords that match your backend
    const demoCredentials = {
      admin: { email: 'admin@demo.com', password: 'admin123' },
      manager: { email: 'manager@demo.com', password: 'manager123' },
      cashier: { email: 'cashier@demo.com', password: 'cashier123' },
      chef: { email: 'chef@demo.com', password: 'chef123' },
      waiter: { email: 'waiter@demo.com', password: 'waiter123' }
    };

    const { email, password } = demoCredentials[role];
    
    console.log(`🔐 Using demo credentials: ${email} / ${password}`);
    
    return await login(email, password);
  };

  const hasPermission = (permission) => {
    if (!user || !user.permissions) return false;
    return user.permissions.includes(permission);
  };

  const refreshUser = async () => {
    try {
      const token = localStorage.getItem('token');
      if (!token || token.startsWith('demo-')) return user;

      const response = await fetch('http://localhost:5000/api/v1/auth/me', {
        method: 'GET',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        }
      });

      if (response.ok) {
        const result = await response.json();
        if (result.success) {
          const userData = result.data;
          setUser(userData);
          localStorage.setItem('user', JSON.stringify(userData));
          return userData;
        }
      }
      return user;
    } catch (error) {
      console.error('Error refreshing user:', error);
      return user;
    }
  };

  const value = {
    user,
    loading,
    isAuthenticated,
    login,
    register,
    logout,
    switchToDemo,
    hasPermission,
    isDemoUser: () => user?.isDemo || false,
    clearAuthData,
    refreshUser
  };

  return (
    <AuthContext.Provider value={value}>
      {!loading && children}
    </AuthContext.Provider>
  );
};

export default AuthContext;