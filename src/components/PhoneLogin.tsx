import { useState } from 'react';
import { Navigate } from 'react-router-dom';
import { signInWithEmailAndPassword, createUserWithEmailAndPassword } from 'firebase/auth';
import { auth } from '../config/firebase';
import { useAuth } from '../context/AuthContext';
import { useDemoRole } from '../context/DemoRoleContext';
import { roleDefaultPaths } from '../config/appNavigation';

export function PhoneLogin() {
  const { user, firebaseUser, loading, error, signOut } = useAuth();
  const { role } = useDemoRole();
  const [register, setRegister] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  if (user) return <Navigate replace to={roleDefaultPaths[role]} />;
  const label = register ? 'Create reporter account' : 'Sign in';
  const input = { width:'100%', padding:12, background:'transparent', color:'inherit', border:'1px solid #78968c', borderRadius:10, marginTop:6 };
  const button = { background:'#126553', padding:14, color:'white', borderRadius:10, fontWeight:600, cursor:'pointer' };
  return <main style={{maxWidth:475, margin:'8vh auto', padding:'2rem', lineHeight:1.55}}>
    <a href="/" style={{color:'inherit'}}>← SevaSetu</a>
    <h1 style={{margin:'22px 0 10px'}}>{label}</h1>
    {(notice || error) && <p role="alert">{notice || error}</p>}
    {firebaseUser ? <>
      {!error ? <p role="status">Checking your account…</p> :
        <button style={button} onClick={() => window.location.reload()}>Retry verification</button>}
      <button style={button} onClick={() => void signOut()}>Sign out</button>
    </> : <form style={{display:'grid',gap:18}} onSubmit={async event => {
      event.preventDefault();
      if (busy || loading) return;
      const form = new FormData(event.currentTarget);
      setBusy(true);
      setNotice('');
      try {
        const submit = register ? createUserWithEmailAndPassword : signInWithEmailAndPassword;
        await submit(auth, String(form.get('email')).trim(), String(form.get('password')));
      } catch (err) {
        const code = (err as {code?: string}).code;
        setNotice(code === 'auth/network-request-failed' ? 'Connection unavailable. Please retry.' :
          code === 'auth/too-many-requests' ? 'Please wait before trying again.' :
          register ? 'Unable to register. Use a valid email and a stronger password, or sign in if registered.' :
          'Unable to sign in. Check your email and password.');
      } finally { setBusy(false); }
    }}>
      <p>{register ? 'New accounts can report community needs.' : 'Use the email linked to your SevaSetu account.'}</p>
      <label>Email address<input style={input} name="email" required type="email" autoComplete="username" /></label>
      <label>Password<input key={label} style={input} name="password" required minLength={register ? 8 : 1} type="password" autoComplete={register ? 'new-password' : 'current-password'} /></label>
      <button style={button} disabled={busy || loading}>{busy || loading ? 'Please wait…' : label}</button>
      <button style={{color:'inherit',textDecoration:'underline',cursor:'pointer'}} type="button" disabled={busy || loading} onClick={()=>{setRegister(!register);setNotice('')}}>{register ? 'Already registered? Sign in' : 'Create a reporter account'}</button>
    </form>}
  </main>;
}
