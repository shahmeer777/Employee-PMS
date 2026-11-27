import {useState,type FormEvent} from "react";

export default function Login({login,busy,error}:{login:(event:FormEvent<HTMLFormElement>)=>void;busy:boolean;error:string}) {
  const [visible,setVisible]=useState(false);
  return (<main className="lg-screen lg-signin">

  
  <aside className="lg-brand">
    <div className="lg-logo"><img src="/engro-holdings-reverse.svg" width="160" height="54" alt="Engro Holdings"/></div>

    <div className="lg-pitch">
      <div className="lg-tag"><i></i>Performance workspace</div>
      <h1>Performance &amp; <span>compensation</span>, in one place.</h1>
      <p>Set goals, run reviews and align rewards across every Engro Holdings business.</p>

      <ul className="lg-features">
        <li>
          <span className="lg-ic"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="6"/><circle cx="12" cy="12" r="2"/></svg></span>
          <div><b>Goals &amp; KPIs</b><small>Cascade objectives from leadership to every team.</small></div>
        </li>
        <li>
          <span className="lg-ic"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="8" y="2" width="8" height="4" rx="1"/><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"/><path d="m9 14 2 2 4-4"/></svg></span>
          <div><b>Fair, calibrated reviews</b><small>Self, manager and HR stages in one workflow.</small></div>
        </li>
        <li>
          <span className="lg-ic"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M3 3v18h18"/><path d="m19 9-5 5-4-4-3 3"/></svg></span>
          <div><b>Insight that drives rewards</b><small>Link performance outcomes to compensation.</small></div>
        </li>
      </ul>
    </div>

    <div className="lg-brand-foot"><span><b>People Operations</b> · Engro Holdings</span><span>FY 2026 cycle</span></div>
  </aside>

  
  <section className="lg-form-side">
    <div className="lg-mobile-logo"><img src="/engro-holdings-reverse.svg" width="140" height="47" alt="Engro Holdings"/></div>
    <div className="lg-form-top">Need access? Contact your workspace administrator.</div>

    <div className="lg-form-wrap">
      <h2>Welcome back</h2>
      <p className="lg-lead">Sign in with your Engro work account to continue.</p>

      <form onSubmit={login}>
        <div className="lg-field">
          <label htmlFor="email">Work email</label>
          <div className="lg-input">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="2" y="4" width="20" height="16" rx="2"/><path d="m22 7-10 6L2 7"/></svg>
            <input id="email" name="email" type="email" placeholder="name@engro.com" autoComplete="username" required/>
          </div>
        </div>

        <div className="lg-field">
          <div className="lg-label-row"><label htmlFor="password" >Password</label></div>
          <div className="lg-input">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>
            <input id="password" name="password" type={visible?"text":"password"} placeholder="Enter your password" autoComplete="current-password" required/>
            <button type="button" className="lg-reveal" aria-label={visible?"Hide password":"Show password"} onClick={()=>setVisible(!visible)}>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/></svg>
            </button>
          </div>
        </div>

        

        <button className="lg-btn lg-btn-primary" type="submit" disabled={busy}>
          {busy?"Signing in…":"Sign in"}
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M5 12h14M13 6l6 6-6 6"/></svg>
        </button>

        
      {error && <p role="alert">{error}</p>}
      </form>

      <div className="lg-secure">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10Z"/><path d="m9 12 2 2 4-4"/></svg>
        <span><b>Confidential workspace.</b> Performance and compensation data is visible only to authorized roles. Activity is logged for audit.</span>
      </div>
    </div>

    <div className="lg-form-foot">
      <span>© 2026 Engro Holdings</span>
      
    </div>
  </section>

</main>);
}
