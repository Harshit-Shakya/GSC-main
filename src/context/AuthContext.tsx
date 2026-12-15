import { API_BASE_URL, DEV_MODE } from '../config/runtime';
/**
 * Authentication Context
 * PRD: Firebase Phone OTP Authentication
 * 
 * Provides auth state and methods for the entire app.
 * Includes DEV_MODE bypass for prototype usage.
 */

import { createContext, useContext, useEffect, useState, ReactNode } from 'react';
import {
  User as FirebaseUser,
  RecaptchaVerifier,
  signInWithPhoneNumber,
  ConfirmationResult,
  signOut as firebaseSignOut,
  onAuthStateChanged,
} from 'firebase/auth';
import { auth } from '../config/firebase';


// Mock user for dev mode
const DEV_USER: User = {
  id: 'dev-user-001',
  phoneNumber: '+919999999999',
  displayName: 'Dev User (NGO Admin)',
  role: 'ngo_admin',
  preferredLanguage: 'en',
  reportsSubmitted: 25,
  reportsResolved: 20,
};

// Mock Firebase token for dev mode
const DEV_TOKEN = 'dev-mock-token-for-prototype';

// User type from our backend
interface User {
  id: string;
  phoneNumber: string;
  displayName?: string;
  role: string;
  preferredLanguage: string;
  reportsSubmitted: number;
  reportsResolved: number;
}

interface AuthContextType {
  user: User | null;
  firebaseUser: FirebaseUser | null;
  loading: boolean;
  error: string | null;
  // Phone auth methods
  sendOTP: (phoneNumber: string) => Promise<void>;
  verifyOTP: (otp: string) => Promise<void>;
  signOut: () => Promise<void>;
  // State
  isAuthenticated: boolean;
  confirmationResult: ConfirmationResult | null;
  // Dev mode
  isDevMode: boolean;
  getAuthToken: () => Promise<string | null>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

// RecaptchaVerifier singleton
let recaptchaVerifier: RecaptchaVerifier | null = null;

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(DEV_MODE ? DEV_USER : null);
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [loading, setLoading] = useState(!DEV_MODE);
  const [error, setError] = useState<string | null>(null);
  const [confirmationResult, setConfirmationResult] = useState<ConfirmationResult | null>(null);

  // Get auth token (for API calls)
  const getAuthToken = async (): Promise<string | null> => {
    if (DEV_MODE) {
      return DEV_TOKEN;
    }
    if (firebaseUser) {
      return await firebaseUser.getIdToken();
    }
    return null;
  };

  // Listen to auth state changes (skip in dev mode)
  useEffect(() => {
    if (DEV_MODE) {
      console.log('🔧 DEV MODE: Auto-logged in as', DEV_USER.displayName);
      setLoading(false);
      return;
    }

    if (!auth?.app) {
      setError('Sign-in is unavailable. Check the Firebase configuration.');
      setLoading(false);
      return;
    }
    const unsubscribe = onAuthStateChanged(auth, async (fbUser) => {
      setFirebaseUser(fbUser);
      setUser(null);
      setError(null);
      
      if (fbUser) {
        // Fetch user profile from backend
        try {
          const token = await fbUser.getIdToken();
          const response = await fetch(`${API_BASE_URL}/auth/verify`, {
            method: 'POST',
            headers: {
              'Authorization': `Bearer ${token}`,
              'Content-Type': 'application/json',
            },
          });
          
          if (response.ok) {
            if (!response.headers.get('content-type')?.includes('application/json')) {
      return { success: false, error: { code: 'INVALID_RESPONSE', message: 'API unavailable (HTTP ' + response.status + '). Check API routing.' } };
    }
    const data = await response.json();
            if (auth.currentUser?.uid === fbUser.uid) setUser(data.data.user);
          } else {
            setError("Profile verification failed. Please retry.");
          }
        } catch (err) {
          setError('Cannot reach the profile service. Please retry.');
        }
      } else {
        setUser(null);
      }
      
      setLoading(false);
    });

    return () => unsubscribe();
  }, []);

  // Initialize recaptcha
  const initRecaptcha = () => {
    if (!recaptchaVerifier) {
      recaptchaVerifier = new RecaptchaVerifier(auth, 'recaptcha-container', {
        size: 'invisible',
        callback: () => {
          console.log('reCAPTCHA solved');
        },
      });
    }
    return recaptchaVerifier;
  };

  // Send OTP to phone number
  const sendOTP = async (phoneNumber: string) => {
    try {
      setError(null);
      setLoading(true);
      
      // Format phone number (ensure +91 prefix for India)
      const formattedPhone = phoneNumber.startsWith('+') 
        ? phoneNumber 
        : `+91${phoneNumber.replace(/^0/, '')}`;
      
      const verifier = initRecaptcha();
      const result = await signInWithPhoneNumber(auth, formattedPhone, verifier);
      setConfirmationResult(result);
    } catch (err: any) {
      console.error('Send OTP error:', err);
      setError(err.message || 'Failed to send OTP');
      recaptchaVerifier?.clear();
      // Reset recaptcha on error
      recaptchaVerifier = null;
    } finally {
      setLoading(false);
    }
  };

  // Verify OTP
  const verifyOTP = async (otp: string) => {
    if (!confirmationResult) {
      setError('No OTP sent. Please request a new OTP.');
      return;
    }

    try {
      setError(null);
      setLoading(true);
      
      await confirmationResult.confirm(otp);
      setConfirmationResult(null);
    } catch (err: any) {
      console.error('Verify OTP error:', err);
      setError(err.message || 'Invalid OTP');
    } finally {
      setLoading(false);
    }
  };

  // Sign out
  const signOut = async () => {
    if (DEV_MODE) {
      // In dev mode, just toggle off (can re-enable by refreshing)
      setUser(null);
      return;
    }
    try {
      await firebaseSignOut(auth);
      setUser(null);
      setConfirmationResult(null);
    } catch (err: any) {
      console.error('Sign out error:', err);
      setError(err.message || 'Failed to sign out');
    }
  };

  const value: AuthContextType = {
    user,
    firebaseUser,
    loading,
    error,
    sendOTP,
    verifyOTP,
    signOut,
    isAuthenticated: !!user,
    confirmationResult,
    isDevMode: DEV_MODE,
    getAuthToken,
  };

  return (
    <AuthContext.Provider value={value}>
      {children}
      {/* Invisible reCAPTCHA container */}
      <div id="recaptcha-container" />
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
