import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { signUp, logIn, type ApiResponse } from '../shared/api/auth';
import { useAuthStore } from '../shared/store/authStore';
import { useAlertStore } from '../shared/store/alertStore';

const LandingPage = () => {
  const navigate = useNavigate();
  const setToken = useAuthStore((state) => state.setToken);
  const [isLogin, setIsLogin] = useState(true);
  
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

    try {
      const response = await logIn({ email: loginEmail, password: loginPassword });
      setToken(response.data.accessToken);
      
      // Use document.startViewTransition if supported, otherwise normal navigate
      if ('startViewTransition' in document) {
        (document as any).startViewTransition(() => {
          navigate('/app');
        });
      } else {
        navigate('/app');
      }
    } catch (err: any) {
      // Cast the caught error to an ApiResponse to read errorCode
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

  return (
    <div className="min-h-screen bg-white flex flex-col items-center justify-center p-4 relative overflow-hidden">
      {/* Target UI 1-1: Light theme Landing Page with Telescope illustration */}
      
      <div className="absolute top-1/4 text-center z-10 w-full">
        <h2 className="text-xl font-semibold mb-1 text-black">Seed Your Next Step</h2>
        <h1 className="text-6xl font-black tracking-widest text-black">SYNAPSE</h1>
      </div>

      <div className="flex w-full max-w-4xl mt-32 relative z-10 items-center justify-between">
        
        {/* Placeholder for Telescope Illustration */}
        <div className="flex-1 flex justify-center mt-10">
          <div className="w-64 h-64 border-4 border-black border-dashed flex items-center justify-center text-black font-bold">
            [Telescope Image Here]
          </div>
        </div>

        {/* Auth Form Container */}
        <div className="w-80 bg-white border border-gray-200 rounded-lg p-6 shadow-sm mr-10 relative">
          
          <div className="mb-4">
            <h3 className="text-lg font-bold text-black border-b pb-2 mb-4">
              {isLogin ? 'Sign In' : 'Sign Up'}
            </h3>
          </div>

          {error && (
            <div className="mb-4 text-xs text-red-500 bg-red-50 border border-red-200 p-2 rounded break-keep">
              {error}
            </div>
          )}

          {isLogin ? (
            /* Login Form */
            <form onSubmit={handleLogin} className="space-y-4">
              <div>
                <label className="block text-xs text-gray-500 mb-1">Email</label>
                <input 
                  type="email" 
                  value={loginEmail}
                  onChange={(e) => setLoginEmail(e.target.value)}
                  placeholder="name@example.com" 
                  className="w-full border border-gray-200 rounded px-3 py-2 text-sm focus:outline-none focus:border-black text-black"
                  required
                />
              </div>
              <div>
                <label className="block text-xs text-gray-500 mb-1">Password</label>
                <input 
                  type="password" 
                  value={loginPassword}
                  onChange={(e) => setLoginPassword(e.target.value)}
                  placeholder="비밀번호" 
                  className="w-full border border-gray-200 rounded px-3 py-2 text-sm focus:outline-none focus:border-black text-black"
                  required
                />
              </div>
              <button 
                type="submit" 
                className="w-full bg-black text-white rounded py-2 text-sm font-medium hover:bg-gray-800 transition-colors"
              >
                Sign In
              </button>
              
              <div className="flex justify-between items-center mt-2">
                <div className="text-xs text-gray-500 underline cursor-pointer hover:text-black">
                  Forgot password?
                </div>
                <div 
                  className="text-xs font-semibold text-blue-500 cursor-pointer hover:underline"
                  onClick={() => setIsLogin(false)}
                >
                  Sign Up
                </div>
              </div>
              
              {/* Divider */}
              <div className="relative py-4">
                <div className="absolute inset-0 flex items-center">
                  <div className="w-full border-t border-gray-200"></div>
                </div>
                <div className="relative flex justify-center text-sm">
                  <span className="px-2 bg-white text-gray-500 text-xs">Or continue with</span>
                </div>
              </div>

              {/* Social Login Buttons */}
              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => {
                    const baseUrl = import.meta.env.VITE_API_URL || 'http://localhost:8080';
                    window.location.href = `${baseUrl}/oauth2/authorization/kakao`;
                  }}
                  className="w-full flex items-center justify-center gap-2 bg-[#FEE500] text-black/85 rounded py-2 text-sm font-bold hover:bg-[#ffeb3b] transition-colors"
                >
                  <img src="https://upload.wikimedia.org/wikipedia/commons/e/e3/KakaoTalk_logo.svg" alt="Kakao" className="w-4 h-4" />
                  카카오
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const baseUrl = import.meta.env.VITE_API_URL || 'http://localhost:8080';
                    window.location.href = `${baseUrl}/oauth2/authorization/google`;
                  }}
                  className="w-full flex items-center justify-center gap-2 bg-white border border-gray-200 text-gray-700 rounded py-2 text-sm font-medium hover:bg-gray-50 transition-colors"
                >
                  <svg className="w-4 h-4" viewBox="0 0 24 24">
                    <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4"/>
                    <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853"/>
                    <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05"/>
                    <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335"/>
                  </svg>
                  구글
                </button>
              </div>
            </form>
          ) : (
            /* Sign Up Form */
            <form onSubmit={handleSignUp} className="space-y-4">
              <div>
                <label className="block text-xs text-gray-500 mb-1">Email</label>
                <input 
                  type="email" 
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@example.com" 
                  className="w-full border border-gray-200 rounded px-3 py-2 text-sm focus:outline-none focus:border-black text-black"
                  required
                />
              </div>
              <div>
                <label className="block text-xs text-gray-500 mb-1">Nickname</label>
                <input 
                  type="text" 
                  value={nickname}
                  onChange={(e) => setNickname(e.target.value)}
                  placeholder="2~10자" 
                  minLength={2}
                  maxLength={10}
                  className="w-full border border-gray-200 rounded px-3 py-2 text-sm focus:outline-none focus:border-black text-black"
                  required
                />
              </div>
              <div>
                <label className="block text-xs text-gray-500 mb-1">Password</label>
                <input 
                  type="password" 
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="8~20자"
                  minLength={8}
                  maxLength={20}
                  className="w-full border border-gray-200 rounded px-3 py-2 text-sm focus:outline-none focus:border-black text-black"
                  required
                />
              </div>
              <div>
                <label className="block text-xs text-gray-500 mb-1">Confirm Password</label>
                <input 
                  type="password" 
                  value={passwordConfirm}
                  onChange={(e) => setPasswordConfirm(e.target.value)}
                  placeholder="비밀번호 재입력" 
                  className="w-full border border-gray-200 rounded px-3 py-2 text-sm focus:outline-none focus:border-black text-black"
                  required
                />
              </div>
              <button 
                type="submit" 
                className="w-full bg-blue-600 text-white rounded py-2 text-sm font-medium hover:bg-blue-700 transition-colors mt-2"
              >
                Create Account
              </button>
              
              <div className="text-center mt-2">
                <span className="text-xs text-gray-500">이미 계정이 있으신가요? </span>
                <span 
                  className="text-xs font-semibold text-black cursor-pointer hover:underline"
                  onClick={() => setIsLogin(true)}
                >
                  로그인하기
                </span>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};

export default LandingPage;
