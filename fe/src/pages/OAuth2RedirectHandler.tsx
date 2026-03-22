import { useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useAuthStore } from '../shared/store/authStore';
import { useAlertStore } from '../shared/store/alertStore';

const OAuth2RedirectHandler = () => {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const setToken = useAuthStore((state) => state.setToken);
  const showAlert = useAlertStore((state) => state.showAlert);

  useEffect(() => {
    const accessToken = searchParams.get('accessToken');
    const error = searchParams.get('error');

    if (accessToken) {
      // 1. 토큰 저장
      setToken(accessToken);
      
      // 2. 로그인 성공 메시지 띄우기
      showAlert('로그인에 성공했습니다.', 'success', 2000);
      
      // 3. 메인 화면으로 이동
      navigate('/app', { replace: true });
    } else if (error) {
      // 에러 발생 시 처리
      showAlert(`소셜 로그인에 실패했습니다. (${error})`, 'error');
      navigate('/', { replace: true });
    } else {
      // 토큰이 없는 비정상적 접근
      showAlert('잘못된 접근입니다.', 'error');
      navigate('/', { replace: true });
    }
  }, [searchParams, navigate, setToken, showAlert]);

  return (
    <div className="min-h-screen w-full bg-black text-white flex flex-col items-center justify-center">
      <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-white mb-4"></div>
      <p className="text-gray-300 tracking-widest text-sm animate-pulse">로그인 처리 중입니다...</p>
    </div>
  );
};

export default OAuth2RedirectHandler;
