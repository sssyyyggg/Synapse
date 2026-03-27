import { useState, useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { resetPassword, type ApiResponse } from '../shared/api/auth';
import { useAlertStore } from '../shared/store/alertStore';
import './LandingPage.css';

const PasswordResetPage = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token');
  const showAlert = useAlertStore((state) => state.showAlert);

  const [password, setPassword] = useState('');
  const [passwordConfirm, setPasswordConfirm] = useState('');
  const [isResetting, setIsResetting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!token) {
      setError('유효하지 않은 링크입니다. 비밀번호 재설정 요청을 다시 진행해주세요.');
    }
  }, [token]);

  const handleReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!token) {
      setError('유효하지 않은 링크입니다.');
      return;
    }

    if (password !== passwordConfirm) {
      setError('비밀번호가 일치하지 않습니다.');
      return;
    }

    setIsResetting(true);

    try {
      await resetPassword({ token, newPassword: password });
      showAlert('비밀번호가 성공적으로 변경되었습니다. 로그인해주세요.', 'success');
      navigate('/', { replace: true, state: { openLogin: true } });
    } catch (err: any) {
      const errorResult = err as ApiResponse<any>;
      setError(errorResult.message || '비밀번호 재설정 중 오류가 발생했습니다.');
    } finally {
      setIsResetting(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 flex flex-col items-center justify-center p-4 relative overflow-hidden font-sans">
      {/* Background Falling Stars */}
      <div className="landing-space-bg transition-opacity duration-1000 opacity-100">
        <div className="static-stars" />
        <div className="falling-star star-1"></div>
        <div className="falling-star star-2"></div>
        <div className="falling-star star-3"></div>
        <div className="falling-star star-4"></div>
        <div className="falling-star star-5"></div>
        <div className="falling-star star-6"></div>
      </div>

      <div className="absolute top-1/4 text-center z-10 w-full pointer-events-none transition-opacity duration-500 opacity-100 mb-12">
        <h2 className="text-xl font-medium tracking-[0.2em] mb-2 text-blue-300">Project</h2>
        <h1 className="text-6xl font-black tracking-[0.4em] text-transparent bg-clip-text bg-gradient-to-r from-blue-400 to-indigo-600 drop-shadow-[0_0_15px_rgba(56,189,248,0.5)]">
          SYNAPSE
        </h1>
      </div>

      {/* Password Reset Modal Overlay (Centered directly) */}
      <div className="relative z-20 flex items-center justify-center mt-48">
        <div className="portal-border portal-shutter-active" style={{ opacity: 0.1 }}></div>
        <div className="w-[380px] relative z-30 animate-in fade-in zoom-in bg-[#0a0f18]/90 border border-slate-700/50 p-8 rounded-xl shadow-[0_0_30px_rgba(56,189,248,0.15)] backdrop-blur-md">
          <div className="mb-6 text-center">
            <h3 className="text-xl font-bold text-white tracking-widest uppercase drop-shadow-[0_0_8px_rgba(255,255,255,0.8)]">
              Create New Password
            </h3>
            <div className="w-12 h-1 bg-blue-500 mx-auto mt-2 rounded shadow-[0_0_10px_rgba(56,189,248,0.8)]"></div>
          </div>

          {!token ? (
            <div className="space-y-6">
              <div className="text-sm text-red-300 bg-red-900/40 border border-red-500/50 p-4 rounded text-center leading-relaxed">
                {error || '유효하지 않거나 만료된 링크입니다.'}<br />
                <span className="text-xs text-red-400 mt-2 block">요청 페이지에서 다시 시도해주세요.</span>
              </div>
              <button
                onClick={() => navigate('/')}
                className="w-full bg-blue-600/90 text-white rounded py-3 text-sm font-bold tracking-widest hover:bg-blue-500 transition-all shadow-[0_0_15px_rgba(37,99,235,0.4)] backdrop-blur-sm"
              >
                RETURN TO LOGIN
              </button>
            </div>
          ) : (
            <form onSubmit={handleReset} className="space-y-4">
              {error && (
                <div className="mb-4 text-xs text-red-300 bg-red-900/30 border border-red-500/50 p-2 rounded break-keep text-center">
                  {error}
                </div>
              )}
              
              <div>
                <label className="block text-[10px] font-bold text-blue-300 tracking-widest uppercase mb-1">
                  New Password
                  <span className="text-slate-500 font-normal ml-2">8~20자</span>
                </label>
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value.slice(0, 20))}
                  placeholder="••••••••"
                  minLength={8}
                  maxLength={20}
                  className={`w-full bg-[#0a0f18]/80 border rounded px-3 py-2 text-sm focus:outline-none transition-all placeholder-slate-600 backdrop-blur-sm ${password.length >= 20 ? 'border-red-500 focus:border-red-500 focus:ring-red-500' : 'border-slate-600/50 focus:border-blue-400 focus:ring-1 focus:ring-blue-400 text-slate-200'}`}
                  required
                  disabled={isResetting}
                />
                {password.length >= 20 && (
                  <p className="text-[10px] text-red-500 mt-1 pl-1 animation-pulse">
                    최대 20자까지 입력 가능합니다. ({password.length}/20)
                  </p>
                )}
              </div>

              <div>
                <label className="block text-[10px] font-bold text-blue-300 tracking-widest uppercase mb-1">
                  Confirm Password
                </label>
                <input
                  type="password"
                  value={passwordConfirm}
                  onChange={(e) => setPasswordConfirm(e.target.value.slice(0, 20))}
                  placeholder="비밀번호 재입력"
                  maxLength={20}
                  className={`w-full bg-[#0a0f18]/80 border rounded px-3 py-2 text-sm focus:outline-none transition-all placeholder-slate-600 backdrop-blur-sm ${passwordConfirm.length >= 20 || (passwordConfirm && password !== passwordConfirm) ? 'border-red-500 focus:border-red-500 focus:ring-red-500' : 'border-slate-600/50 focus:border-blue-400 focus:ring-1 focus:ring-blue-400 text-slate-200'}`}
                  required
                  disabled={isResetting}
                />
                {passwordConfirm.length >= 20 && (
                  <p className="text-[10px] text-red-500 mt-1 pl-1 animation-pulse">
                    최대 20자까지 입력 가능합니다. ({passwordConfirm.length}/20)
                  </p>
                )}
              </div>

              <button
                type="submit"
                disabled={isResetting}
                className="w-full bg-blue-600/90 text-white rounded py-2 text-sm font-bold tracking-widest hover:bg-blue-500 transition-all shadow-[0_0_15px_rgba(37,99,235,0.4)] backdrop-blur-sm mt-4 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {isResetting ? 'UPDATING...' : 'CHANGE PASSWORD'}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};

export default PasswordResetPage;
