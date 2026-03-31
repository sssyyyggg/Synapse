import { useState, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { signUp, logIn, resetPasswordRequest, checkEmail, type ApiResponse } from '../shared/api/auth';
import { useAuthStore } from '../shared/store/authStore';
import { useAlertStore } from '../shared/store/alertStore';
import { TelescopeSvg } from '../components/TelescopeSvg';
import './LandingPage.css';

const LandingPage = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const setToken = useAuthStore((state) => state.setToken);
  const [isLogin, setIsLogin] = useState(true);
  const [showModalForm, setShowModalForm] = useState(false);
  const [animationStage, setAnimationStage] = useState<'idle' | 'zooming' | 'blackout' | 'modal' | 'searching' | 'shutter-closing' | 'shutter-opening' | 'closing'>('idle');
  const [isLoggingIn, setIsLoggingIn] = useState(false);

  const [isForgotPassword, setIsForgotPassword] = useState(false);
  const [forgotPasswordEmail, setForgotPasswordEmail] = useState('');
  const [isPasswordResetRequesting, setIsPasswordResetRequesting] = useState(false);
  const [passwordResetSuccess, setPasswordResetSuccess] = useState('');

  useEffect(() => {
    if (location.state?.openLogin) {
      setAnimationStage('modal');
      setShowModalForm(true);
      setIsLogin(true);
      // Clean up state so it doesn't re-open on manual refresh
      window.history.replaceState({}, document.title);
    }
  }, [location.state]);

  const handleConnectClick = () => {
    setAnimationStage('zooming');
    // Start revealing the portal (circle) after 400ms (zooming is now 0.6s)
    setTimeout(() => {
      setAnimationStage('blackout');
      // Let the portal open before showing modal content
      setTimeout(() => {
        setAnimationStage('modal');
        setShowModalForm(true);
      }, 400);
    }, 400);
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
  const [isEmailAvailable, setIsEmailAvailable] = useState<boolean | null>(null);
  const [checkedEmail, setCheckedEmail] = useState('');
  const [isCheckingEmail, setIsCheckingEmail] = useState(false);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setIsLoggingIn(true);

    try {
      const response = await logIn({ email: loginEmail, password: loginPassword });
      const token = response.data.accessToken;

      // Stage 1: Search for workspace (Panning)
      setAnimationStage('searching');

      setTimeout(() => {
        // Stage 2: Shutter Close (Iris pinch)
        setAnimationStage('shutter-closing');

        setTimeout(() => {
          // Stage 3: Shutter Open (Reveal workspace)
          setAnimationStage('shutter-opening');

          setTimeout(() => {
            // Stage 4: Final Navigation
            setToken(token);
            if ('startViewTransition' in document) {
              (document as any).startViewTransition(() => {
                navigate('/app');
              });
            } else {
              navigate('/app');
            }
          }, 1000); // Wait for opening animation to cover screen
        }, 600); // Shutter close duration
      }, 1500); // Searching duration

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

  const handleCheckEmail = async () => {
    if (!email) {
      setError('이메일을 입력해주세요.');
      return;
    }
    // simple email regex check
    if (!/^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,64}$/.test(email)) {
      setError('올바른 이메일 형식이 아닙니다.');
      return;
    }

    setError('');
    setIsCheckingEmail(true);
    try {
      const response = await checkEmail(email);
      const isAvailable = response.data;
      setIsEmailAvailable(isAvailable);
      setCheckedEmail(email);
      if (!isAvailable) {
        setError('이미 사용 중인 이메일입니다.');
      } else {
        setError('');
      }
    } catch (err: any) {
      const errorResult = err as ApiResponse<any>;
      setError(errorResult.message || '이메일 중복 확인 중 오류가 발생했습니다.');
    } finally {
      setIsCheckingEmail(false);
    }
  };

  const handleSignUp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (email !== checkedEmail || !isEmailAvailable) {
      setError('이메일 중복 확인을 진행해주세요.');
      return;
    }

    if (password !== passwordConfirm) {
      setError('비밀번호가 일치하지 않습니다.');
      return;
    }

    if (nickname.length > 20) {
      setError('닉네임은 20자 이하여야 합니다.');
      return;
    }

    if (password.length < 8 || password.length > 20) {
      setError('비밀번호는 8자 이상 20자 이하로 입력해주세요.');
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
      <div className={`landing-space-bg transition-opacity duration-1000 ${animationStage === 'idle' || animationStage === 'closing' ? 'opacity-100' : 'opacity-0'}`}>
        <div className="static-stars" />
        <div className="falling-star star-1"></div>
        <div className="falling-star star-2"></div>
        <div className="falling-star star-3"></div>
        <div className="falling-star star-4"></div>
        <div className="falling-star star-5"></div>
        <div className="falling-star star-6"></div>
      </div>

      <div className={`absolute top-1/4 text-center z-10 w-full pointer-events-none transition-opacity duration-500 ${animationStage === 'idle' || animationStage === 'closing' ? 'opacity-100' : 'opacity-0'}`}>
        <h2 className="text-[26px] font-medium tracking-[0.2em] mb-2 text-blue-300">Project</h2>
        <h1 className={`text-6xl font-black tracking-[0.4em] text-transparent bg-clip-text bg-gradient-to-r from-blue-400 to-indigo-600 ${animationStage === 'idle' || animationStage === 'closing' ? 'drop-shadow-[0_0_15px_rgba(56,189,248,0.5)]' : 'drop-shadow-none'}`}>
          SYNAPSE
        </h1>
      </div>

      <div className="flex w-full max-w-5xl mt-32 relative z-10 items-center justify-between pointer-events-none">

        {/* 💡 수정: 망원경 애니메이션 클래스 교체 (줌인 -> 페이드아웃) */}
        <div className="flex-1 flex justify-end mr-10 md:mr-24 items-center pointer-events-none">
          <div className="w-[300px] h-[300px] md:w-[450px] md:h-[450px] relative">
            <TelescopeSvg
              className={`w-full h-full opacity-90 pointer-events-auto transition-all 
                ${animationStage === 'idle' ? 'drop-shadow-[0_0_30px_rgba(56,189,248,0.15)] fade-in duration-1000 hover:scale-[1.03] hover:drop-shadow-[0_0_50px_rgba(56,189,248,0.4)]' : 'telescope-fade-out drop-shadow-none'}
                ${animationStage === 'closing' ? 'telescope-shrinking' : ''}`}
            />
          </div>
        </div>

        {/* Initial Connect Button (Right Side) */}
        {!showModalForm && (
          <div className={`w-[360px] flex flex-col items-center justify-center mr-10 animate-fade-in transition-opacity duration-300 pointer-events-auto ${animationStage === 'idle' || animationStage === 'closing' ? 'opacity-100' : 'opacity-0 pointer-events-none'}`}>
            <p className="text-slate-400 text-[22px] mb-4 tracking-widest uppercase">System Online</p>
            <button
              onClick={handleConnectClick}
              className="px-8 py-4 bg-blue-900/60 border border-blue-500/50 rounded-full text-blue-300 font-bold tracking-[0.2em] hover:bg-blue-600/50 hover:text-white hover:scale-105 transition-all shadow-[0_0_30px_rgba(56,189,248,0.2)] hover:shadow-[0_0_50px_rgba(56,189,248,0.6)]"
            >
              INITIALIZE CONNECTION
            </button>
          </div>
        )}

      </div>

      {/* Camera Panning System (Syncs hole and ring) */}
      <div className={`fixed inset-0 z-[60] pointer-events-none overflow-hidden ${animationStage === 'searching' ? 'portal-searching' : ''}`}>
        {/* Blackout overlay with circular hole reveal */}
        <div
          className={`portal-overlay absolute inset-0 
            ${animationStage !== 'idle' && animationStage !== 'zooming' && animationStage !== 'closing' ? 'portal-overlay-active' : ''} 
            ${animationStage === 'shutter-opening' ? 'portal-overlay-expanding' : ''}`}
        />

        {/* Synchronized Portal Border (Blue ring) */}
        <div className="absolute inset-0 z-[65] flex items-center justify-center pointer-events-none overflow-hidden">
          <div className={`portal-border 
            ${animationStage !== 'idle' && animationStage !== 'zooming' && animationStage !== 'closing' ? 'portal-border-revealed' : ''}
            ${animationStage === 'shutter-closing' || animationStage === 'shutter-opening' ? 'portal-shutter-active' : ''}`}>

            {/* Stars and Content (Visible only after expand or during modal) */}
            <div className={`transition-opacity duration-700 w-full h-full relative ${animationStage === 'blackout' ? 'opacity-0' : 'opacity-100'}`}>
              {/* Stars inside the telescope view */}
              <div className={`transition-opacity duration-300 ${animationStage === 'shutter-closing' || animationStage === 'shutter-opening' ? 'opacity-0' : 'opacity-100'}`}>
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

              {/* Workspace Preview Mockup (Expanding from center on reveal) */}
              <div className="workspace-mockup absolute inset-0 z-0">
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

              {/* Aperture Shutter Blades */}
              <div className={`aperture-shutter-mask absolute inset-0 z-10 
                ${animationStage === 'shutter-closing' ? 'shutter-close' : ''} 
                ${animationStage === 'shutter-opening' ? 'shutter-open' : ''}`}>
                <div className="shutter-container">
                  <div className="shutter-blade blade-1"></div>
                  <div className="shutter-blade blade-2"></div>
                  <div className="shutter-blade blade-3"></div>
                  <div className="shutter-blade blade-4"></div>
                  <div className="shutter-blade blade-5"></div>
                  <div className="shutter-blade blade-6"></div>
                  <div className="shutter-blade blade-7"></div>
                  <div className="shutter-blade blade-8"></div>
                </div>
              </div>

              {/* Inner lens glare/reflection */}
              <div className="portal-lens-glare"></div>
              <div className="portal-lens-rim"></div>

              {/* Telescope Reticle (Crosshair) */}
              <div className="portal-reticle portal-reticle-h"></div>
              <div className="portal-reticle portal-reticle-v"></div>
              <div className="portal-reticle-center"></div>
            </div>
          </div>
        </div>
      </div>

      {/* Login Modal Overlay */}
      {showModalForm && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center overflow-hidden">
          {/* Modal Contents (Positioned inside the portal via absolute centering) */}
          <div className={`w-[380px] relative z-[80] bg-[#0a0f18] border border-slate-700/50 p-8 rounded-xl shadow-[0_0_30px_rgba(56,189,248,0.15)] transition-all duration-500 ${animationStage === 'searching' || animationStage === 'shutter-closing' || animationStage === 'shutter-opening' ? 'opacity-0 scale-95 pointer-events-none' : 'animate-in fade-in zoom-in'}`}>

            {/* Close Modal Button */}
            <button
              type="button"
              onClick={() => {
                setShowModalForm(false);
                setAnimationStage('blackout'); // Modal disappears into black void
                setTimeout(() => {
                  setAnimationStage('closing'); // Shrink transitions kick in safely
                  setTimeout(() => setAnimationStage('idle'), 600); // Back to idle 0.6s later
                }, 200); // 0.2s inside blackout
              }}
              className="absolute -top-10 right-0 text-slate-400 hover:text-blue-400 transition-all duration-300 hover:scale-110 p-2"
            >
              <svg className="w-6 h-6 drop-shadow-[0_0_8px_rgba(56,189,248,0.4)]" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>

            <div className="mb-6 text-center">
              <h3 className="text-[22px] font-bold text-white tracking-widest uppercase drop-shadow-[0_0_8px_rgba(255,255,255,0.8)]">
                {isForgotPassword ? 'Reset Password' : isLogin ? 'Sign In' : 'Sign Up'}
              </h3>
              <div className="w-12 h-1 bg-blue-500 mx-auto mt-2 rounded shadow-[0_0_10px_rgba(56,189,248,0.8)]"></div>
            </div>

            {error && (
              <div className="mb-4 text-[16px] text-red-300 bg-red-900/30 border border-red-500/50 p-2 rounded break-keep text-center">
                {error}
              </div>
            )}

            {passwordResetSuccess && (
              <div className="mb-4 text-[16px] text-blue-300 bg-blue-900/30 border border-blue-500/50 p-2 rounded break-keep text-center">
                {passwordResetSuccess}
              </div>
            )}

            {isForgotPassword ? (
              /* Forgot Password Form */
              <form onSubmit={handleForgotPassword} className="space-y-4">
                <div>
                  <label className="block text-[15px] font-bold text-blue-300 tracking-widest uppercase mb-1">Email</label>
                  <input
                    type="email"
                    value={forgotPasswordEmail}
                    onChange={(e) => setForgotPasswordEmail(e.target.value)}
                    placeholder="name@example.com"
                    className="w-full bg-[#0a0f18] border border-slate-600/50 rounded px-3 py-2 text-[18px] focus:outline-none focus:border-blue-400 focus:ring-1 focus:ring-blue-400 text-slate-200 transition-colors placeholder-slate-600"
                    required
                    disabled={isPasswordResetRequesting}
                  />
                </div>
                <button
                  type="submit"
                  disabled={isPasswordResetRequesting}
                  className="w-full bg-blue-600 text-white rounded py-2 text-[18px] font-bold tracking-widest hover:bg-blue-500 transition-all shadow-[0_0_15px_rgba(37,99,235,0.4)] mt-2 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {isPasswordResetRequesting ? 'REQUESTING...' : 'SEND RESET LINK'}
                </button>
                <div className="text-center mt-3">
                  <span
                    className="text-[13px] font-bold text-blue-400 cursor-pointer hover:text-blue-300 transition-colors uppercase tracking-widest"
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
                  <label className="block text-[15px] font-bold text-blue-300 tracking-widest uppercase mb-1">Email</label>
                  <input
                    type="email"
                    value={loginEmail}
                    onChange={(e) => setLoginEmail(e.target.value)}
                    placeholder="name@example.com"
                    className="w-full bg-[#0a0f18] border border-slate-600/50 rounded px-3 py-2 text-[18px] focus:outline-none focus:border-blue-400 focus:ring-1 focus:ring-blue-400 text-slate-200 transition-colors placeholder-slate-600"
                    required
                    disabled={isLoggingIn}
                  />
                </div>
                <div>
                  <label className="block text-[15px] font-bold text-blue-300 tracking-widest uppercase mb-1">Password</label>
                  <input
                    type="password"
                    value={loginPassword}
                    onChange={(e) => setLoginPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full bg-[#0a0f18] border border-slate-600/50 rounded px-3 py-2 text-[18px] focus:outline-none focus:border-blue-400 focus:ring-1 focus:ring-blue-400 text-slate-200 transition-colors placeholder-slate-600"
                    required
                    disabled={isLoggingIn}
                  />
                </div>
                <button
                  type="submit"
                  disabled={isLoggingIn}
                  className="w-full bg-blue-600 text-white rounded py-2 text-[18px] font-bold tracking-widest hover:bg-blue-500 transition-all shadow-[0_0_15px_rgba(37,99,235,0.4)] mt-2 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {isLoggingIn ? 'AUTHENTICATING...' : 'ACCESS'}
                </button>

                <div className="flex justify-between items-center mt-3 px-1">
                  <div
                    className="text-[13px] text-slate-400 hover:text-white transition-colors cursor-pointer uppercase tracking-wider"
                    onClick={() => {
                      setIsForgotPassword(true);
                      setError('');
                      setPasswordResetSuccess('');
                    }}
                  >
                    Forgot password?
                  </div>
                  <div
                    className="text-[13px] font-bold text-blue-400 cursor-pointer hover:text-blue-300 transition-colors tracking-widest uppercase"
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
                  <div className="relative flex justify-center text-[22px]">
                    <span className="px-2 bg-[#0a0f18] text-slate-500 text-[14px] uppercase tracking-[0.2em]">Or authenticate via</span>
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
                    className="w-full flex items-center justify-center gap-2 bg-[#ffeb3b] text-black/90 rounded py-2 pr-2 text-[16px] font-bold hover:brightness-105 transition-all backdrop-blur-sm"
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
                    className="w-full flex items-center justify-center gap-2 bg-white/10 border border-white/10 text-white rounded py-2 pr-2 text-[16px] font-bold hover:bg-white/20 transition-all backdrop-blur-sm"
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
                  <label className="block text-[15px] font-bold text-blue-300 tracking-widest uppercase mb-1">Email</label>
                  <div className="flex gap-2">
                    <input
                      type="email"
                      value={email}
                      onChange={(e) => {
                        setEmail(e.target.value);
                        if (isEmailAvailable !== null) setIsEmailAvailable(null);
                      }}
                      placeholder="name@example.com"
                      className="flex-1 bg-[#0a0f18]/80 border border-slate-600/50 rounded px-3 py-2 text-[18px] focus:outline-none focus:border-blue-400 focus:ring-1 focus:ring-blue-400 text-slate-200 transition-colors placeholder-slate-600 backdrop-blur-sm"
                      required
                    />
                    <button
                      type="button"
                      onClick={handleCheckEmail}
                      disabled={isCheckingEmail || !email}
                      className="bg-blue-600/90 text-white rounded px-3 py-2 text-[16px] font-bold tracking-widest hover:bg-blue-500 transition-all shadow-[0_0_15px_rgba(37,99,235,0.4)] backdrop-blur-sm disabled:opacity-50 disabled:cursor-not-allowed whitespace-nowrap"
                    >
                      {isCheckingEmail ? 'CHECKING...' : 'CHECK'}
                    </button>
                  </div>
                  {isEmailAvailable !== null && email === checkedEmail && (
                    <div className={`mt-1 text-[15px] font-medium ${isEmailAvailable ? 'text-green-400' : 'text-red-400'}`}>
                      {isEmailAvailable ? '사용 가능한 이메일입니다.' : '이미 사용 중이거나 사용할 수 없는 이메일입니다.'}
                    </div>
                  )}
                </div>
                <div>
                  <label className="block text-[15px] font-bold text-blue-300 tracking-widest uppercase mb-1">Nickname</label>
                  <input
                    type="text"
                    value={nickname}
                    onChange={(e) => setNickname(e.target.value.slice(0, 20))}
                    placeholder="2~20자"
                    minLength={2}
                    maxLength={20}
                    className={`w-full bg-[#0a0f18]/80 border rounded px-3 py-2 text-[18px] focus:outline-none transition-all text-slate-200 placeholder-slate-600 backdrop-blur-sm ${nickname.length >= 20 ? 'border-red-500 focus:border-red-500 focus:ring-red-500' : 'border-slate-600/50 focus:border-blue-400 focus:ring-1 focus:ring-blue-400'}`}
                    required
                  />
                  {nickname.length >= 20 && (
                    <div className="mt-1 text-[15px] text-red-400 font-medium">
                      닉네임은 최대 20자까지 가능합니다. ({nickname.length}/20)
                    </div>
                  )}
                </div>
                <div>
                  <label className="block text-[15px] font-bold text-blue-300 tracking-widest uppercase mb-1">Password</label>
                  <input
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value.slice(0, 20))}
                    placeholder="8~20자"
                    minLength={8}
                    maxLength={20}
                    className={`w-full bg-[#0a0f18]/80 border rounded px-3 py-2 text-[18px] focus:outline-none transition-all text-slate-200 placeholder-slate-600 backdrop-blur-sm ${(password.length >= 20 || (password.length > 0 && (password.length < 8 || password.length > 20))) ? 'border-red-500 focus:border-red-500 focus:ring-red-500' : 'border-slate-600/50 focus:border-blue-400 focus:ring-1 focus:ring-blue-400'}`}
                    required
                  />
                  {password.length >= 20 && (
                    <div className="mt-1 text-[15px] text-red-400 font-medium">
                      비밀번호는 최대 20자까지 가능합니다. ({password.length}/20)
                    </div>
                  )}
                </div>
                <div>
                  <label className="block text-[15px] font-bold text-blue-300 tracking-widest uppercase mb-1">Confirm Password</label>
                  <input
                    type="password"
                    value={passwordConfirm}
                    onChange={(e) => setPasswordConfirm(e.target.value.slice(0, 20))}
                    placeholder="비밀번호 재입력"
                    maxLength={20}
                    className={`w-full bg-[#0a0f18]/80 border rounded px-3 py-2 text-[18px] focus:outline-none transition-all text-slate-200 placeholder-slate-600 backdrop-blur-sm ${passwordConfirm.length > 0 && password !== passwordConfirm ? 'border-red-500 focus:border-red-500 focus:ring-red-500' : 'border-slate-600/50 focus:border-blue-400 focus:ring-1 focus:ring-blue-400'}`}
                    required
                  />
                  {passwordConfirm.length > 0 && password !== passwordConfirm && (
                    <div className="mt-1 text-[15px] text-red-400 font-medium">
                      비밀번호가 일치하지 않습니다.
                    </div>
                  )}
                </div>
                <button
                  type="submit"
                  className="w-full bg-blue-600/90 text-white rounded py-2 text-[18px] font-bold tracking-widest hover:bg-blue-500 transition-all shadow-[0_0_15px_rgba(37,99,235,0.4)] backdrop-blur-sm mt-3"
                >
                  INITIALIZE ACCOUNT
                </button>

                <div className="text-center mt-3">
                  <span className="text-[13px] text-slate-500 uppercase tracking-widest">Already have an account? </span>
                  <span
                    className="text-[13px] font-bold text-blue-400 cursor-pointer hover:text-blue-300 transition-colors uppercase tracking-widest"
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