import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { signUp, logIn, resetPasswordRequest, type ApiResponse } from '../shared/api/auth';
import { useAuthStore } from '../shared/store/authStore';
import { useAlertStore } from '../shared/store/alertStore';
import { ObservatorySvg } from '../components/ObservatorySvg';
import './LandingPage.css';

const LandingPage = () => {
  const navigate = useNavigate();
  const setToken = useAuthStore((state) => state.setToken);
  const [isLogin, setIsLogin] = useState(true);
  const [showModalForm, setShowModalForm] = useState(false);
  const [animationStage, setAnimationStage] = useState<'idle' | 'zooming' | 'blackout' | 'modal' | 'panning' | 'workspace-reveal'>('idle');
  const [isLoggingIn, setIsLoggingIn] = useState(false);

  const [isForgotPassword, setIsForgotPassword] = useState(false);
  const [forgotPasswordEmail, setForgotPasswordEmail] = useState('');
  const [isPasswordResetRequesting, setIsPasswordResetRequesting] = useState(false);
  const [passwordResetSuccess, setPasswordResetSuccess] = useState('');

  const handleConnectClick = () => {
    setAnimationStage('zooming');
    // Start revealing the portal (circle) after 800ms, while it's still zooming (1.2s in CSS)
    setTimeout(() => {
      setAnimationStage('blackout');
      // Let the portal (circle) open completely (0.5s in CSS) before showing modal content
      setTimeout(() => {
        setAnimationStage('modal');
        setShowModalForm(true);
      }, 600);
    }, 700);
  };

  // Login form state
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');

  // Registration form state
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [passwordConfirm, setPasswordConfirm] = useState('');
  const [nickname, setNickname] = useState('');
  const [error, setError] = useState('');

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setIsLoggingIn(true);

    try {
      const response = await logIn({ email: loginEmail, password: loginPassword });
      const token = response.data.accessToken;

      // Stage 1: Fast Warp inside slit
      setAnimationStage('panning');

      setTimeout(() => {
        // Stage 2: Reveal Workspace full screen from deep space circle
        setAnimationStage('workspace-reveal');

        setTimeout(() => {
          // Final Navigation
          setToken(token);
          if ('startViewTransition' in document) {
            (document as any).startViewTransition(() => {
              navigate('/app');
            });
          } else {
            navigate('/app');
          }
        }, 1500); // Wait for zoom in animation
      }, 3000); // 3 seconds of panning/searching

    } catch (err: any) {
      setIsLoggingIn(false);
      const errorResult = err as ApiResponse<any>;
      if (errorResult.errorCode === 'A002' || errorResult.errorCode === 'U001') {
        setError('이메일 또는 비밀번호가 일치하지 않습니다.');
      } else {
        setError(errorResult.message || '로그인 중 서버 오류가 발생했습니다.');
      }
    }
  };

  const handleSignUp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (password !== passwordConfirm) {
      setError('비밀번호가 일치하지 않습니다.');
      return;
    }

    try {
      await signUp({ email, password, nickname });
      useAlertStore.getState().showAlert('회원가입이 완료되었습니다! 로그인해주세요.', 'success');
      setIsLogin(true); // Switch back to login
      // Clear form
      setEmail('');
      setPassword('');
      setPasswordConfirm('');
      setNickname('');
    } catch (err: any) {
      const errorResult = err as ApiResponse<any>;
      setError(errorResult.message || '회원가입 중 오류가 발생했습니다.');
    }
  };

  const handleForgotPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setPasswordResetSuccess('');
    setIsPasswordResetRequesting(true);

    try {
      await resetPasswordRequest({ email: forgotPasswordEmail });
      setPasswordResetSuccess('비밀번호 재설정 이메일이 발송되었습니다. 이메일을 확인해주세요.');
    } catch (err: any) {
      const errorResult = err as ApiResponse<any>;
      setError(errorResult.message || '요청 중 오류가 발생했습니다.');
    } finally {
      setIsPasswordResetRequesting(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 flex flex-col items-center justify-center p-4 relative overflow-hidden font-sans">

      {/* Background Falling Stars */}
      <div className={`landing-space-bg transition-opacity duration-1000 ${animationStage !== 'idle' ? 'opacity-0' : 'opacity-100'}`}>
        <div className="static-stars" />
        <div className="falling-star star-1"></div>
        <div className="falling-star star-2"></div>
        <div className="falling-star star-3"></div>
        <div className="falling-star star-4"></div>
        <div className="falling-star star-5"></div>
        <div className="falling-star star-6"></div>
      </div>

      <div className={`absolute top-[20%] text-center z-10 w-full pointer-events-none transition-opacity duration-1000 flex flex-col items-center justify-center ${animationStage !== 'idle' && animationStage !== 'zooming' ? 'opacity-0' : 'opacity-100'}`}>
        <h2 className="text-sm font-medium tracking-[0.3em] mb-1 text-white">project</h2>
        <h1 className="text-6xl font-light tracking-[0.1em] text-white">
          SYNAPSE
        </h1>
        
        {!showModalForm && (
          <div className={`mt-14 transition-opacity duration-500 pointer-events-auto ${animationStage !== 'idle' ? 'opacity-0 pointer-events-none' : 'opacity-100'}`}>
            <button
              onClick={handleConnectClick}
              className="px-8 py-3 bg-[rgba(255,255,255,0.05)] border border-white/10 rounded-full text-white font-bold tracking-[0.15em] text-sm hover:bg-white/10 hover:scale-105 transition-all shadow-[0_0_20px_rgba(255,255,255,0.1),inset_0_0_15px_rgba(255,255,255,0.05)] backdrop-blur-sm"
            >
              INITIALIZE CONNECTION
            </button>
          </div>
        )}
      </div>

      {/* Centered Observatory SVG at the bottom of the screen */}
      <div className={`absolute bottom-[-10vh] w-full flex justify-center pointer-events-none transition-opacity duration-1000 ${animationStage === 'blackout' || animationStage === 'modal' || animationStage === 'star-trails-fast' || animationStage === 'star-trails-blur' || animationStage === 'workspace-reveal' ? 'opacity-0' : 'opacity-100'}`}>
        <div className="w-[500px] h-[375px] md:w-[700px] md:h-[525px] relative">
          <ObservatorySvg
            className={`w-full h-full transition-all 
              ${animationStage === 'zooming' ? 'observatory-enter-active' : 'fade-in duration-1000'}`}
          />
        </div>
      </div>

      {/* Container for portal hole and ring */}
      {/* 
        ==============================
        INTERIOR DOME ARCHITECTURE 
        ============================== 
        Visible during 'modal' stage. Mimics a real observatory interior with beige curved panels and a telescope.
      */}
      <div className={`fixed inset-0 z-[55] flex flex-col pointer-events-none transition-opacity duration-1000 ${animationStage === 'blackout' || animationStage === 'modal' ? 'opacity-100' : 'opacity-0'}`}>
        
        {/* Top Section: Walls and Slit */}
        <div className="flex-1 flex justify-between">
          {/* Left Curved Wall */}
          <div className="flex-1 bg-[#dfdbd8] border-r-[12px] border-[#c0bbb5] relative overflow-hidden shadow-[20px_0_50px_rgba(0,0,0,0.8)] pointer-events-auto">
             <div className="absolute right-10 top-0 bottom-0 w-2 bg-[#d5d1cc]"></div>
             <div className="absolute right-32 top-0 bottom-0 w-2 bg-[#d5d1cc]"></div>
             <div className="absolute right-60 top-0 bottom-0 w-2 bg-[#d5d1cc]"></div>
             
             {/* Control Box */}
             <div className="absolute top-1/2 right-10 w-32 h-24 bg-[#cfcac5] shadow-md rounded-sm border border-[#b5afa9] flex flex-col justify-center gap-2 p-4">
                <div className="w-1/2 h-2 bg-[#b5afa9] rounded-sm mb-2"></div>
                <div className="flex gap-2">
                  <div className="w-3 h-3 rounded-full bg-red-500 shadow-[0_0_8px_rgba(239,68,68,0.8)]"></div>
                  <div className="w-3 h-3 rounded-full bg-green-500 shadow-[0_0_8px_rgba(16,185,129,0.8)]"></div>
                </div>
             </div>
          </div>
          
          {/* The Slit (Transparent gap where we see the sky) */}
          <div className="w-[380px] md:w-[420px] bg-transparent pointer-events-none"></div>
          
          {/* Right Curved Wall */}
          <div className="flex-1 bg-[#dfdbd8] border-l-[12px] border-[#c0bbb5] relative overflow-hidden shadow-[-20px_0_50px_rgba(0,0,0,0.8)] pointer-events-auto">
             <div className="absolute left-10 top-0 bottom-0 w-2 bg-[#d5d1cc]"></div>
             <div className="absolute left-32 top-0 bottom-0 w-2 bg-[#d5d1cc]"></div>
             <div className="absolute left-60 top-0 bottom-0 w-2 bg-[#d5d1cc]"></div>
          </div>
        </div>

        {/* Bottom Section: Base wall and Telescope */}
        <div className="h-[30vh] w-full bg-[#eeeae6] border-t-[12px] border-[#d5d1cc] relative flex justify-center z-10 shadow-[0_-10px_30px_rgba(0,0,0,0.5)] pointer-events-auto">
           {/* Telescope Graphic */}
           <div className="absolute -top-[15vh] w-32 h-64 flex flex-col items-center">
               <div className="w-20 h-[140px] bg-white rounded-t-xl rotate-12 origin-bottom shadow-[10px_10px_20px_rgba(0,0,0,0.3)] border-2 border-slate-200 relative mb-[-20px] z-10">
                   <div className="absolute top-0 w-full h-10 bg-slate-800 rounded-t-lg"></div>
                   <div className="absolute top-12 right-[-10px] w-6 h-10 bg-slate-200 rounded-md border border-slate-300"></div>
               </div>
               <div className="w-28 h-24 bg-slate-100 rounded-[40px] border-4 border-slate-300 shadow-lg z-20 flex flex-col items-center justify-center relative">
                  <div className="w-16 h-16 rounded-full border-4 border-slate-400"></div>
                  <div className="absolute -right-16 top-4 w-12 h-12 rounded-full border-[6px] border-slate-400 opacity-80"></div>
               </div>
               <div className="w-16 h-20 bg-slate-200 mt-2 border-x-4 border-slate-300 drop-shadow-md"></div>
           </div>
        </div>
      </div>

      {/* Frame for the view outside the slit, and the expanding workspace reveal */}
      <div className={`fixed inset-0 z-[50] pointer-events-none overflow-hidden transition-opacity duration-1000 ${animationStage === 'idle' || animationStage === 'zooming' ? 'opacity-0' : 'opacity-100'}`}>
        <div className="workspace-reveal-mask absolute inset-0">
          <div className={`transition-opacity duration-700 w-full h-full relative ${animationStage === 'blackout' ? 'opacity-0' : 'opacity-100'}`}>
              
              {/* Static Stars inside the telescope view (Faded out when star trails start) */}
              <div className={`transition-opacity duration-300 ${animationStage === 'star-trails-fast' || animationStage === 'star-trails-blur' || animationStage === 'workspace-reveal' ? 'opacity-0' : 'opacity-100'}`}>
                <div className="portal-star star-p1"></div>
                <div className="portal-star star-p2"></div>
                <div className="portal-star star-p3"></div>
                <div className="portal-star star-p4"></div>
                <div className="portal-star star-p5"></div>
                <div className="portal-star star-p6"></div>
                <div className="portal-star star-p7"></div>
                <div className="portal-star star-p8"></div>
                <div className="portal-star star-p9"></div>
                <div className="portal-star star-p10"></div>
                <div className="portal-star star-p11"></div>
                <div className="portal-star star-p12"></div>
                <div className="portal-star star-p13"></div>
                <div className="portal-star star-p14"></div>
                <div className="portal-star star-p15"></div>
              </div>

              {/* Warp Transition (Visible during hyperspeed/observation transition) */}
              <div className={`warp-container absolute inset-0 z-0 transition-opacity duration-500 
                ${animationStage === 'star-trails-fast' || animationStage === 'star-trails-blur' ? 'opacity-100' : 'opacity-0'}
                ${animationStage === 'star-trails-blur' || animationStage === 'workspace-reveal' ? 'warp-blur-bg' : ''}
              `}>
                <div className={`warp-tunnel ${animationStage === 'star-trails-blur' ? 'warp-decelerate' : ''}`}></div>
                <div className={`warp-rings ${animationStage === 'star-trails-blur' ? 'warp-decelerate' : ''}`}></div>
                <div className={`warp-rings warp-rings-2 ${animationStage === 'star-trails-blur' ? 'warp-decelerate' : ''}`}></div>
                <div className={`warp-rings warp-rings-3 ${animationStage === 'star-trails-blur' ? 'warp-decelerate' : ''}`}></div>
              </div>

              {/* Workspace Preview Mockup (Expanding from center on reveal) */}
              <div className={`workspace-mockup absolute inset-0 z-[5] ${animationStage === 'workspace-reveal' ? 'reveal-active' : ''}`}>
                <div className="mock-workspace-bg"></div>
                <div className="mock-sidebar"></div>
                <div className="mock-graph-container">
                  <div className="mock-node n1"></div>
                  <div className="mock-node n2"></div>
                  <div className="mock-node n3"></div>
                  <div className="mock-link l1"></div>
                </div>
                <div className="mock-editor">
                  <div className="mock-line w-[80%]"></div>
                  <div className="mock-line w-[60%]"></div>
                  <div className="mock-line w-[90%]"></div>
                </div>
              </div>

            </div>
        </div>
      </div>

      {/* Login Modal Overlay */}
      {showModalForm && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center overflow-hidden">
            {/* Modal Contents */}
            <div className={`w-[360px] relative z-[80] transition-all duration-500 ${animationStage === 'panning' || animationStage === 'workspace-reveal' ? 'opacity-0 scale-95 pointer-events-none' : 'animate-in fade-in zoom-in'}`}>

            {/* Close Modal Button */}
            <button
              type="button"
              onClick={() => {
                setShowModalForm(false);
                setAnimationStage('idle');
              }}
              className="absolute -top-12 right-0 text-slate-500 hover:text-white transition-colors"
            >
              <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>

            <div className="mb-6 text-center">
              <h3 className="text-xl font-bold text-white tracking-widest uppercase drop-shadow-[0_0_8px_rgba(255,255,255,0.8)]">
                {isForgotPassword ? 'Reset Password' : isLogin ? 'Sign In' : 'Sign Up'}
              </h3>
              <div className="w-12 h-1 bg-blue-500 mx-auto mt-2 rounded shadow-[0_0_10px_rgba(56,189,248,0.8)]"></div>
            </div>

            {error && (
              <div className="mb-4 text-xs text-red-300 bg-red-900/30 border border-red-500/50 p-2 rounded break-keep text-center">
                {error}
              </div>
            )}

            {passwordResetSuccess && (
              <div className="mb-4 text-xs text-blue-300 bg-blue-900/30 border border-blue-500/50 p-2 rounded break-keep text-center">
                {passwordResetSuccess}
              </div>
            )}

            {isForgotPassword ? (
              /* Forgot Password Form */
              <form onSubmit={handleForgotPassword} className="space-y-4">
                <div>
                  <label className="block text-[10px] font-bold text-blue-300 tracking-widest uppercase mb-1">Email</label>
                  <input
                    type="email"
                    value={forgotPasswordEmail}
                    onChange={(e) => setForgotPasswordEmail(e.target.value)}
                    placeholder="name@example.com"
                    className="w-full bg-[#0a0f18]/80 border border-slate-600/50 rounded px-3 py-2 text-sm focus:outline-none focus:border-blue-400 focus:ring-1 focus:ring-blue-400 text-slate-200 transition-colors placeholder-slate-600 backdrop-blur-sm"
                    required
                    disabled={isPasswordResetRequesting}
                  />
                </div>
                <button
                  type="submit"
                  disabled={isPasswordResetRequesting}
                  className="w-full bg-blue-600/90 text-white rounded py-2 text-sm font-bold tracking-widest hover:bg-blue-500 transition-all shadow-[0_0_15px_rgba(37,99,235,0.4)] backdrop-blur-sm mt-2 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {isPasswordResetRequesting ? 'REQUESTING...' : 'SEND RESET LINK'}
                </button>
                <div className="text-center mt-3">
                  <span
                    className="text-[10px] font-bold text-blue-400 cursor-pointer hover:text-blue-300 transition-colors uppercase tracking-widest"
                    onClick={() => {
                      setIsForgotPassword(false);
                      setIsLogin(true);
                      setError('');
                      setPasswordResetSuccess('');
                    }}
                  >
                    Return to Login
                  </span>
                </div>
              </form>
            ) : isLogin ? (
              /* Login Form */
              <form onSubmit={handleLogin} className="space-y-4">
                <div>
                  <label className="block text-[10px] font-bold text-blue-300 tracking-widest uppercase mb-1">Email</label>
                  <input
                    type="email"
                    value={loginEmail}
                    onChange={(e) => setLoginEmail(e.target.value)}
                    placeholder="name@example.com"
                    className="w-full bg-[#0a0f18]/80 border border-slate-600/50 rounded px-3 py-2 text-sm focus:outline-none focus:border-blue-400 focus:ring-1 focus:ring-blue-400 text-slate-200 transition-colors placeholder-slate-600 backdrop-blur-sm"
                    required
                    disabled={isLoggingIn}
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-blue-300 tracking-widest uppercase mb-1">Password</label>
                  <input
                    type="password"
                    value={loginPassword}
                    onChange={(e) => setLoginPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full bg-[#0a0f18]/80 border border-slate-600/50 rounded px-3 py-2 text-sm focus:outline-none focus:border-blue-400 focus:ring-1 focus:ring-blue-400 text-slate-200 transition-colors placeholder-slate-600 backdrop-blur-sm"
                    required
                    disabled={isLoggingIn}
                  />
                </div>
                <button
                  type="submit"
                  disabled={isLoggingIn}
                  className="w-full bg-blue-600/90 text-white rounded py-2 text-sm font-bold tracking-widest hover:bg-blue-500 transition-all shadow-[0_0_15px_rgba(37,99,235,0.4)] backdrop-blur-sm mt-2 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {isLoggingIn ? 'AUTHENTICATING...' : 'ACCESS'}
                </button>

                <div className="flex justify-between items-center mt-3 px-1">
                  <div
                    className="text-[10px] text-slate-400 hover:text-white transition-colors cursor-pointer uppercase tracking-wider"
                    onClick={() => {
                      setIsForgotPassword(true);
                      setError('');
                      setPasswordResetSuccess('');
                    }}
                  >
                    Forgot password?
                  </div>
                  <div
                    className="text-[10px] font-bold text-blue-400 cursor-pointer hover:text-blue-300 transition-colors tracking-widest uppercase"
                    onClick={() => {
                      setIsLogin(false);
                      setError('');
                    }}
                  >
                    Create Account
                  </div>
                </div>

                {/* Divider */}
                <div className="relative py-4">
                  <div className="absolute inset-0 flex items-center">
                    <div className="w-full border-t border-slate-700/50"></div>
                  </div>
                  <div className="relative flex justify-center text-sm">
                    <span className="px-2 bg-transparent text-slate-500 text-[9px] uppercase tracking-[0.2em]">Or authenticate via</span>
                  </div>
                </div>

                {/* Social Login Buttons */}
                <div className="grid grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      const baseUrl = import.meta.env.VITE_API_URL || 'https://j14a203.p.ssafy.io';
                      window.location.href = `${baseUrl}/oauth2/authorization/kakao`;
                    }}
                    className="w-full flex items-center justify-center gap-2 bg-[#FEE500]/80 text-black/90 rounded py-2 text-xs font-bold hover:bg-[#ffeb3b] transition-all backdrop-blur-sm"
                  >
                    <img src="https://upload.wikimedia.org/wikipedia/commons/e/e3/KakaoTalk_logo.svg" alt="Kakao" className="w-3 h-3 opacity-90" />
                    KAKAO
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const baseUrl = import.meta.env.VITE_API_URL || 'https://j14a203.p.ssafy.io';
                      window.location.href = `${baseUrl}/oauth2/authorization/google`;
                    }}
                    className="w-full flex items-center justify-center gap-2 bg-white/10 border border-white/10 text-white rounded py-2 text-xs font-bold hover:bg-white/20 transition-all backdrop-blur-sm"
                  >
                    <svg className="w-3 h-3" viewBox="0 0 24 24">
                      <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4" />
                      <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853" />
                      <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05" />
                      <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335" />
                    </svg>
                    GOOGLE
                  </button>
                </div>
              </form>
            ) : (
              /* Sign Up Form */
              <form onSubmit={handleSignUp} className="space-y-3">
                <div>
                  <label className="block text-[10px] font-bold text-blue-300 tracking-widest uppercase mb-1">Email</label>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="name@example.com"
                    className="w-full bg-[#0a0f18]/80 border border-slate-600/50 rounded px-3 py-2 text-sm focus:outline-none focus:border-blue-400 focus:ring-1 focus:ring-blue-400 text-slate-200 transition-colors placeholder-slate-600 backdrop-blur-sm"
                    required
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-blue-300 tracking-widest uppercase mb-1">Nickname</label>
                  <input
                    type="text"
                    value={nickname}
                    onChange={(e) => setNickname(e.target.value)}
                    placeholder="2~10자"
                    minLength={2}
                    maxLength={10}
                    className="w-full bg-[#0a0f18]/80 border border-slate-600/50 rounded px-3 py-2 text-sm focus:outline-none focus:border-blue-400 focus:ring-1 focus:ring-blue-400 text-slate-200 transition-colors placeholder-slate-600 backdrop-blur-sm"
                    required
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-blue-300 tracking-widest uppercase mb-1">Password</label>
                  <input
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="8~20자"
                    minLength={8}
                    maxLength={20}
                    className="w-full bg-[#0a0f18]/80 border border-slate-600/50 rounded px-3 py-2 text-sm focus:outline-none focus:border-blue-400 focus:ring-1 focus:ring-blue-400 text-slate-200 transition-colors placeholder-slate-600 backdrop-blur-sm"
                    required
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-blue-300 tracking-widest uppercase mb-1">Confirm Password</label>
                  <input
                    type="password"
                    value={passwordConfirm}
                    onChange={(e) => setPasswordConfirm(e.target.value)}
                    placeholder="비밀번호 재입력"
                    className="w-full bg-[#0a0f18]/80 border border-slate-600/50 rounded px-3 py-2 text-sm focus:outline-none focus:border-blue-400 focus:ring-1 focus:ring-blue-400 text-slate-200 transition-colors placeholder-slate-600 backdrop-blur-sm"
                    required
                  />
                </div>
                <button
                  type="submit"
                  className="w-full bg-blue-600/90 text-white rounded py-2 text-sm font-bold tracking-widest hover:bg-blue-500 transition-all shadow-[0_0_15px_rgba(37,99,235,0.4)] backdrop-blur-sm mt-3"
                >
                  INITIALIZE ACCOUNT
                </button>

                <div className="text-center mt-3">
                  <span className="text-[10px] text-slate-500 uppercase tracking-widest">Already have an account? </span>
                  <span
                    className="text-[10px] font-bold text-blue-400 cursor-pointer hover:text-blue-300 transition-colors uppercase tracking-widest"
                    onClick={() => {
                      setIsLogin(true);
                      setError('');
                    }}
                  >
                    Return to Login
                  </span>
                </div>
              </form>
            )}
          </div>
        </div>
      )}

    </div>
  );
};

export default LandingPage;
