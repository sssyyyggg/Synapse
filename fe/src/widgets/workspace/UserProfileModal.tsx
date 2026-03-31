import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { useAuthStore } from '../../shared/store/authStore';
import { useAlertStore } from '../../shared/store/alertStore';
import { useConfirmStore } from '../../shared/store/confirmStore';
import { getUserInfo, updateUserInfo, changePassword, withdrawUser, type UserResponse } from '../../shared/api/user';

interface UserProfileModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const UserProfileModal: React.FC<UserProfileModalProps> = ({ isOpen, onClose }) => {
  const [activeTab, setActiveTab] = useState<'profile' | 'security'>('profile');
  const [userData, setUserData] = useState<UserResponse | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  // Profile Form States
  const [nickname, setNickname] = useState('');

  // Security Form States
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  const token = useAuthStore(state => state.accessToken);
  const logout = useAuthStore(state => state.logout);
  const showAlert = useAlertStore(state => state.showAlert);
  const showConfirm = useConfirmStore(state => state.showConfirm);

  const getUserId = () => {
    if (!token) return null;
    try {
      const payload = JSON.parse(atob(token.split('.')[1]));
      return Number(payload.sub);
    } catch {
      return null;
    }
  };

  const userId = getUserId();

  useEffect(() => {
    if (isOpen && userId && !userData) {
      loadUserData();
    }
    if (!isOpen) {
      // Reset state on close
      setActiveTab('profile');
      setNickname('');
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
    }
  }, [isOpen, userId]);

  const loadUserData = async () => {
    if (!userId) return;
    try {
      setIsLoading(true);
      const res = await getUserInfo(userId);
      setUserData(res.data);
      setNickname(res.data.nickname);
    } catch (e: any) {
      showAlert(e.message || '유저 정보를 불러오는데 실패했습니다.', 'error');
    } finally {
      setIsLoading(false);
    }
  };

  const handleUpdateProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!userId) return;

    if (!nickname.trim()) {
      showAlert('닉네임을 입력해주세요.', 'warning');
      return;
    }
    if (nickname.trim().length > 20) {
      showAlert('닉네임은 20자를 넘을 수 없습니다.', 'warning');
      return;
    }

    try {
      setIsLoading(true);
      await updateUserInfo(userId, { nickname: nickname.trim() });
      showAlert('프로필 정보가 수정되었습니다.', 'success');
      loadUserData(); // refresh
    } catch (e: any) {
      showAlert(e.message || '프로필 수정에 실패했습니다.', 'error');
    } finally {
      setIsLoading(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!userId) return;

    if (!currentPassword) {
      showAlert('현재 비밀번호를 입력해주세요.', 'warning');
      return;
    }
    if (newPassword.length < 8) {
      showAlert('새 비밀번호는 8자 이상이어야 합니다.', 'warning');
      return;
    }
    if (newPassword.length > 20) {
      showAlert('새 비밀번호는 20자를 넘을 수 없습니다.', 'warning');
      return;
    }
    if (newPassword !== confirmPassword) {
      showAlert('새 비밀번호 재입력이 일치하지 않습니다.', 'warning');
      return;
    }

    try {
      setIsLoading(true);
      await changePassword(userId, {
        currentPassword,
        newPassword
      });
      showAlert('비밀번호가 성공적으로 변경되었습니다.', 'success');
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
    } catch (e: any) {
      showAlert(e.message || '비밀번호 변경에 실패했습니다. (현재 비밀번호를 확인하세요)', 'error');
    } finally {
      setIsLoading(false);
    }
  };

  const handleWithdraw = async () => {
    if (!userId) return;

    const isConfirmed = await showConfirm("정말로 탈퇴하시겠습니까? \n모든 데이터가 복구 불가능하게 삭제됩니다.");
    if (!isConfirmed) return;

    try {
      setIsLoading(true);
      await withdrawUser(userId);
      showAlert("계정이 성공적으로 삭제되었습니다.", "success");
      logout(); // Clear local state
      onClose(); // Close modal
    } catch (e: any) {
      showAlert(e.message || "계정 삭제에 실패했습니다. 다시 시도해주세요.", "error");
    } finally {
      setIsLoading(false);
    }
  };

  if (!isOpen) return null;

  return createPortal(
    <div className="fixed inset-0 z-[5000] flex items-center justify-center p-4">
      {/* Backdrop (Transparent for full visibility) */}
      <div
        className="absolute inset-0 bg-transparent transition-opacity"
        onClick={onClose}
      />

      {/* Modal Box */}
      <div className="relative w-full max-w-xl bg-slate-900/80 backdrop-blur-xl border border-white/10 rounded-xl shadow-[0_8px_32px_rgba(0,0,0,0.6)] overflow-hidden flex flex-col transform transition-all">

        {/* Glow Accents */}
        <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[60%] h-[1px] opacity-80" style={{ background: 'linear-gradient(90deg, transparent, #3b82f6, transparent)' }} />
        <div className="absolute bottom-0 left-1/2 -translate-x-1/2 w-[40%] h-[1px] opacity-50" style={{ background: 'linear-gradient(90deg, transparent, #3b82f6, transparent)' }} />

        {/* Header */}
        <div className="flex justify-between items-center px-6 py-4 border-b border-white/5 bg-white/5">
          <h2 className="text-[26px] font-bold tracking-wider text-white flex items-center gap-2">
            <svg className="w-5 h-5 text-blue-400" fill="currentColor" viewBox="0 0 20 20"><path fillRule="evenodd" d="M10 9a3 3 0 100-6 3 3 0 000 6zm-7 9a7 7 0 1114 0H3z" clipRule="evenodd" /></svg>
            프로필 설정
          </h2>
          <button onClick={onClose} className="text-slate-400 hover:text-white transition-colors bg-white/5 hover:bg-white/10 p-1 rounded">
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
          </button>
        </div>

        {/* Loading Overlay */}
        {isLoading && !userData && (
          <div className="absolute inset-0 z-10 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm">
            <div className="w-8 h-8 border-2 border-blue-500 border-t-transparent rounded-full animate-spin"></div>
          </div>
        )}

        {/* Tabs */}
        <div className="flex px-6 pt-4 space-x-6 border-b border-white/5">
          <button
            className={`pb-3 text-[22px] font-medium tracking-wide transition-colors relative ${activeTab === 'profile' ? 'text-blue-400' : 'text-slate-400 hover:text-slate-200'}`}
            onClick={() => setActiveTab('profile')}
          >
            계정 정보
            {activeTab === 'profile' && (
              <div className="absolute bottom-0 left-0 right-0 h-[2px] bg-blue-500 shadow-[0_0_8px_#3b82f6]" />
            )}
          </button>

          {(!userData?.socialType || userData?.socialType === 'NONE') && (
            <button
              className={`pb-3 text-[22px] font-medium tracking-wide transition-colors relative ${activeTab === 'security' ? 'text-blue-400' : 'text-slate-400 hover:text-slate-200'}`}
              onClick={() => setActiveTab('security')}
            >
              보안 설정
              {activeTab === 'security' && (
                <div className="absolute bottom-0 left-0 right-0 h-[2px] bg-blue-500 shadow-[0_0_8px_#3b82f6]" />
              )}
            </button>
          )}
        </div>

        {/* Content Area */}
        <div className="p-6">
          {activeTab === 'profile' && userData && (
            <form onSubmit={handleUpdateProfile} className="space-y-5 animate-fadeIn">

              <div className="flex items-center space-x-5 mb-4 px-2">
                <div className="w-16 h-16 rounded-full bg-blue-500/10 border border-blue-500/30 flex items-center justify-center overflow-hidden shrink-0 shadow-[0_0_15px_rgba(59,130,246,0.1)]">
                  {userData.profileImage ? (
                    <img src={userData.profileImage} alt="Profile" className="w-full h-full object-cover" />
                  ) : (
                    <span className="text-[31px] font-bold text-blue-400 uppercase tracking-wider">
                      {userData.nickname ? userData.nickname.charAt(0) : '?'}
                    </span>
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-[26px] font-bold text-white truncate tracking-wide">{userData.nickname}</p>
                  <p className="text-[17px] text-slate-500 font-bold uppercase tracking-[0.2em] mt-1 opacity-70">Synapse 사용자</p>
                </div>
              </div>

              <div>
                <label className="block text-[20px] font-semibold text-slate-400 uppercase tracking-wider mb-1.5">이메일 주소</label>
                <div className="w-full bg-[#0d121f] border border-white/5 rounded-md px-3 py-2.5 text-[22px] text-slate-400 flex items-center justify-between">
                  <span className="truncate">{userData.email}</span>
                  {userData.socialType !== 'NONE' && (
                    <span className="text-[17px] bg-white/10 px-2 py-0.5 rounded text-slate-300 font-bold tracking-wider">{userData.socialType}</span>
                  )}
                </div>
              </div>

              <div>
                <label className="block text-[20px] font-semibold text-slate-400 uppercase tracking-wider mb-1.5">닉네임</label>
                <input
                  type="text"
                  maxLength={20}
                  value={nickname}
                  onChange={(e) => setNickname(e.target.value.slice(0, 20))}
                  className={`w-full bg-[#1a2133] border rounded-md px-3 py-2 text-[22px] text-slate-200 outline-none transition-all ${nickname.length >= 20 ? 'border-red-500 focus:border-red-500 focus:ring-red-500' : 'border-slate-600 focus:border-blue-500 focus:ring-1 focus:ring-blue-500'}`}
                  placeholder="닉네임을 입력하세요"
                />
                {nickname.length >= 20 && (
                  <p className="text-[17px] text-red-500 mt-1 pl-1">
                    닉네임은 최대 20자까지 가능합니다. ({nickname.length}/20)
                  </p>
                )}
              </div>

              <div className="pt-2 flex justify-end">
                <button
                  type="submit"
                  disabled={isLoading}
                  className="bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white font-medium tracking-wide text-[22px] px-5 py-2 rounded-md transition-all shadow-[0_0_10px_rgba(37,99,235,0.3)] hover:shadow-[0_0_15px_rgba(37,99,235,0.5)] flex items-center"
                >
                  {isLoading ? '저장 중...' : '변경사항 저장'}
                </button>
              </div>

              {/* Danger Zone - Simplified Link Style */}
              <div className="pt-10 flex flex-col items-center">
                <button
                  type="button"
                  onClick={handleWithdraw}
                  disabled={isLoading}
                  className="text-[20px] font-bold text-slate-600 hover:text-red-500/80 transition-colors uppercase tracking-[0.2em] underline underline-offset-4 decoration-slate-800"
                >
                  계정 탈퇴
                </button>
                <p className="text-[14px] text-slate-700 mt-2 uppercase tracking-tighter opacity-40">
                  모든 데이터가 영구적으로 삭제됩니다.
                </p>
              </div>
            </form >
          )}

          {
            activeTab === 'security' && (!userData?.socialType || userData?.socialType === 'NONE') && (
              <form onSubmit={handleChangePassword} className="space-y-4 animate-fadeIn">
                <div>
                  <label className="block text-[20px] font-semibold text-slate-400 uppercase tracking-wider mb-1.5">현재 비밀번호</label>
                  <input
                    type="password"
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                    className="w-full bg-[#1a2133] border border-slate-600 rounded-md px-3 py-2 text-[22px] text-slate-200 outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 transition-all font-mono"
                    placeholder="••••••••"
                    autoComplete="current-password"
                  />
                </div >

                <div>
                  <label className="block text-[20px] font-semibold text-slate-400 uppercase tracking-wider mb-1.5">새 비밀번호</label>
                  <input
                    type="password"
                    maxLength={20}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value.slice(0, 20))}
                    className={`w-full bg-[#1a2133] border ${newPassword.length >= 20 ? 'border-red-500 focus:ring-red-500' : 'border-slate-600 focus:border-blue-500 focus:ring-blue-500'} rounded-md px-3 py-2 text-[22px] text-slate-200 outline-none focus:ring-1 transition-all font-mono`}
                    placeholder="8자 ~ 20자 입력"
                    autoComplete="new-password"
                  />
                  {
                    newPassword.length >= 20 && (
                      <p className="text-[17px] text-red-500 mt-1 pl-1">
                        비밀번호는 최대 20자까지 가능합니다. ({newPassword.length}/20)
                      </p>
                    )
                  }
                </div >

                <div>
                  <label className="block text-[20px] font-semibold text-slate-400 uppercase tracking-wider mb-1.5">새 비밀번호 확인</label>
                  <input
                    type="password"
                    maxLength={20}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value.slice(0, 20))}
                    className={`w-full bg-[#1a2133] border ${confirmPassword.length > 0 && newPassword !== confirmPassword ? 'border-red-500 focus:ring-red-500' : 'border-slate-600 focus:border-blue-500 focus:ring-blue-500'} rounded-md px-3 py-2 text-[22px] text-slate-200 outline-none focus:ring-1 transition-all font-mono`}
                    placeholder="비밀번호 재입력"
                    autoComplete="new-password"
                  />
                  {
                    confirmPassword.length > 0 && newPassword !== confirmPassword && (
                      <p className="text-[17px] text-red-500 mt-1 pl-1">
                        비밀번호가 일치하지 않습니다.
                      </p>
                    )
                  }
                </div >

                <div className="pt-3 flex justify-end">
                  <button
                    type="submit"
                    disabled={isLoading}
                    className="bg-slate-700 hover:bg-slate-600 border border-slate-600 disabled:opacity-50 text-white font-medium tracking-wide text-[22px] px-5 py-2 rounded-md transition-all flex items-center"
                  >
                    {isLoading ? '업데이트 중...' : '비밀번호 변경'}
                  </button>
                </div>
              </form >
            )
          }
        </div >
      </div >

      <style>{`
        @keyframes fadeIn {
          from { opacity: 0; transform: translateY(5px); }
          to { opacity: 1; transform: translateY(0); }
        }
        .animate-fadeIn {
          animation: fadeIn 0.3s ease-out forwards;
        }
      `}</style>
    </div >,
    document.body
  );
};

export default UserProfileModal;
