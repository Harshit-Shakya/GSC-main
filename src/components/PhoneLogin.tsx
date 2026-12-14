import { useState } from 'react';
import { Navigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useDemoRole } from '../context/DemoRoleContext';
import { roleDefaultPaths } from '../config/appNavigation';

export function PhoneLogin() {
  const { user, firebaseUser, loading, error, confirmationResult, sendOTP, verifyOTP, signOut } = useAuth();
  const { role } = useDemoRole();
  const [phone, setPhone] = useState('');
  const [code, setCode] = useState('');
  if (user) return <Navigate replace to={roleDefaultPaths[role]} />;
  return <main style={{maxWidth:460, margin:'10vh auto', padding:'2rem', lineHeight:1.6}}>
    <a href="/">← SevaSetu</a>
    <h1>Sign in</h1>
    {error && <p role="alert">{error}</p>}
    {firebaseUser ? <>
      {loading || !error ? <p role="status">Checking your account…</p> :
        <button onClick={() => window.location.reload()}>Retry verification</button>}
      <button onClick={() => void signOut()}>Sign out</button>
    </> : <form style={{display:'grid',gap:18}} onSubmit={event => {
      event.preventDefault();
      if (!loading) void (confirmationResult ? verifyOTP(code) : sendOTP(phone.trim()));
    }}>
      {confirmationResult ? <label>Six-digit SMS code
        <input required autoComplete="one-time-code" inputMode="numeric" pattern="[0-9]{6}" value={code} onChange={e=>setCode(e.target.value)} />
      </label> : <label>Indian mobile number
        <input required type="tel" autoComplete="tel" pattern="([+]91)?[6-9][0-9]{9}" placeholder="10 digits" value={phone} onChange={e=>setPhone(e.target.value)} />
      </label>}
      <button style={{background:'#106052',padding:12,color:'white',borderRadius:10}} disabled={loading}>{loading ? 'Please wait…' : confirmationResult ? 'Verify code' : 'Send SMS code'}</button>
      {confirmationResult && <button type="button" onClick={()=>window.location.reload()}>Use another number</button>}
    </form>}
  </main>;
}
