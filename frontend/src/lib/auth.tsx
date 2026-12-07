import {createContext,useCallback,useContext,useEffect,useMemo,useRef,useState,type ReactNode} from 'react';
import {ApiError,authAvailability,requestOtp,telegramPoll,telegramStart,verifyOtp,getMe,setUnauthorizedHandler,type ApiUser,type AuthAvailability} from './api';

/**
 * Customer session.
 *
 * The ordering API authenticates with a JWT (`Authorization: Bearer …`), and the
 * frontend had no way to obtain one — which is why checkout could only ever be a
 * preview. Sign-in is phone + one-time code, matching POST /auth/request-otp and
 * POST /auth/verify.
 *
 * The token lives in localStorage so a reload does not sign the customer out
 * mid-checkout. That is a real trade-off: a stolen token is valid for 30 days.
 * Server-side revocation does not exist yet, so this is noted rather than solved.
 */

const TOKEN_KEY='sushichef.token.v1';

type AuthContextValue={
  token:string|null;
  user:ApiUser|null;
  ready:boolean;
  available:AuthAvailability;
  /** False until /health has answered: before that, "no method" means "unknown". */
  methodsReady:boolean;
  requestCode:(phone:string)=>Promise<string|null>;
  signIn:(phone:string,code:string)=>Promise<void>;
  /** Opens Telegram (the caller supplies the window) and waits for the bot. */
  signInWithTelegram:(openTelegram:(webLink:string)=>void)=>Promise<void>;
  /** Re-reads /me, e.g. after the details form saved. */
  refreshUser:()=>Promise<void>;
  signOut:()=>void;
  /** Ends the session after a 401/403 — wired to lib/api.ts so no page has to. */
  expireSession:()=>void;
};

const AuthContext=createContext<AuthContextValue|null>(null);

export function AuthProvider({children}:{children:ReactNode}){
  const [token,setToken]=useState<string|null>(()=>localStorage.getItem(TOKEN_KEY));
  const [user,setUser]=useState<ApiUser|null>(null);
  const [ready,setReady]=useState(false);

  // Validate the stored token once, so an expired or revoked one does not leave
  // the UI looking signed in until the first order fails.
  useEffect(()=>{
    let alive=true;
    if(!token){setReady(true);return;}
    getMe(token)
      .then(({user:me})=>{if(alive)setUser(me);})
      .catch((err)=>{
        if(!alive)return;
        // Only a *rejected* token ends the session. This used to clear on any
        // failure, so an API restart signed the customer out mid-checkout — the
        // same bug the Flutter app had (see state.dart restore()).
        if(err instanceof ApiError&&(err.status===401||err.status===403)){
          localStorage.removeItem(TOKEN_KEY);
          setToken(null);
          setUser(null);
        }
      })
      .finally(()=>{if(alive)setReady(true);});
    return ()=>{alive=false;};
    // eslint-disable-next-line react-hooks/exhaustive-deps
  },[]);

  const requestCode=useCallback(async(phone:string)=>{
    const result=await requestOtp(phone);
    // devCode is only present when the API runs with OTP_DEV_MODE=1; showing it
    // is a development convenience, never a production path.
    return result.devCode??null;
  },[]);

  const signIn=useCallback(async(phone:string,code:string)=>{
    const result=await verifyOtp(phone,code);
    localStorage.setItem(TOKEN_KEY,result.token);
    setToken(result.token);
    setUser(result.user);
  },[]);

  const signOut=useCallback(()=>{
    localStorage.removeItem(TOKEN_KEY);
    setToken(null);
    setUser(null);
  },[]);

  /**
   * The same thing as signing out, but reached from a rejected request rather
   * than the button. Registered with lib/api.ts, which calls it whenever a
   * token-bearing request comes back 401/403 — otherwise the UI kept showing a
   * signed-in shell while every call failed.
   */
  const expireSession=useCallback(()=>{
    localStorage.removeItem(TOKEN_KEY);
    setToken(null);
    setUser(null);
  },[]);

  useEffect(()=>{
    setUnauthorizedHandler(expireSession);
    return ()=>setUnauthorizedHandler(null);
  },[expireSession]);

  /**
   * A phone number can be attached while the customer is in another window — the
   * bot's "share my number" button is the usual case. The app refetches on resume
   * (shell.dart); the website has to refetch on focus, or it keeps saying
   * "No phone number yet" until someone reloads.
   */
  useEffect(()=>{
    if(!token)return;
    let alive=true;
    const refresh=()=>{
      getMe(token)
        .then(({user:me})=>{if(alive)setUser(me);})
        .catch(()=>{/* a background refetch must never sign anyone out */});
    };
    const onVisible=()=>{if(document.visibilityState==='visible')refresh();};
    window.addEventListener('focus',refresh);
    document.addEventListener('visibilitychange',onVisible);
    return ()=>{alive=false;window.removeEventListener('focus',refresh);document.removeEventListener('visibilitychange',onVisible);};
  },[token]);

  // Which buttons to show. Fetched once: the answer only changes on redeploy.
  const [available,setAvailable]=useState<AuthAvailability>({phone:false,telegram:false,google:false,facebook:false,apple:false});
  const [methodsReady,setMethodsReady]=useState(false);
  useEffect(()=>{let alive=true;authAvailability().then(value=>{if(alive){setAvailable(value);setMethodsReady(true);}});return()=>{alive=false;};},[]);

  /** Set by the caller's click handler so a popup blocker cannot eat the tab. */
  const waiting=useRef(false);

  const signInWithTelegram=useCallback(async(openTelegram:(webLink:string)=>void)=>{
    const challenge=await telegramStart();
    openTelegram(challenge.webLink);
    waiting.current=true;
    const deadline=Date.now()+90_000;
    try{
      while(Date.now()<deadline&&waiting.current){
        await new Promise(resolve=>setTimeout(resolve,2000));
        try{
          const result=await telegramPoll(challenge.nonce);
          if(result.status==='linked'&&result.token&&result.user){
            localStorage.setItem(TOKEN_KEY,result.token);
            setToken(result.token);
            setUser(result.user);
            return;
          }
        }catch(err){
          // A nonce that is spent or dead ends the attempt; a network blip does not.
          if(err instanceof ApiError&&['nonce_expired','nonce_used','invalid_nonce'].includes(err.code))throw err;
        }
      }
      throw new ApiError(0,'telegram_timeout','Telegram did not answer in time.');
    }finally{
      waiting.current=false;
    }
  },[]);

  const refreshUser=useCallback(async()=>{
    if(!token)return;
    const {user:me}=await getMe(token);
    setUser(me);
  },[token]);

  const value=useMemo<AuthContextValue>(()=>({token,user,ready,available,methodsReady,requestCode,signIn,signInWithTelegram,refreshUser,signOut,expireSession}),[token,user,ready,available,methodsReady,requestCode,signIn,signInWithTelegram,refreshUser,signOut,expireSession]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(){
  const value=useContext(AuthContext);
  if(!value)throw new Error('useAuth must be used inside <AuthProvider>');
  return value;
}
