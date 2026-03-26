import { createBrowserRouter } from 'react-router-dom';
import { lazy, Suspense } from 'react';
import MainLayout from '@/widgets/layout/MainLayout';
import ProtectedRoute from './ProtectedRoute';
import NotFoundPage from './pages/NotFoundPage'; // 💡 404 페이지 임포트

// 거대한 라이브러리가 포함된 페이지들을 로드 시점에 분할(Code Splitting)하여 다운로드
const LandingPage = lazy(() => import('@/pages/LandingPage'));
const WorkspacePage = lazy(() => import('@/pages/WorkspacePage'));
const OAuth2RedirectHandler = lazy(() => import('@/pages/OAuth2RedirectHandler'));
const PasswordResetPage = lazy(() => import('@/pages/PasswordResetPage'));

// 페이지 로딩 시 띄워줄 fallback UI (사용자의 요청으로 로딩 화면 삭제)
const LoadingFallback = () => null;

export const router = createBrowserRouter([
  {
    path: '/',
    element: (
      <Suspense fallback={<LoadingFallback />}>
        <LandingPage />
      </Suspense>
    ),
  },
  {
    path: '/oauth2/redirect',
    element: (
      <Suspense fallback={<LoadingFallback />}>
        <OAuth2RedirectHandler />
      </Suspense>
    ),
  },
  {
    path: '/redirect',
    element: (
      <Suspense fallback={<LoadingFallback />}>
        <OAuth2RedirectHandler />
      </Suspense>
    ),
  },
  {
    path: '/reset-password',
    element: (
      <Suspense fallback={<LoadingFallback />}>
        <PasswordResetPage />
      </Suspense>
    ),
  },
  {
    path: '/app',
    element: (
      <ProtectedRoute>
        <MainLayout />
      </ProtectedRoute>
    ),
    // 💡 라우팅 중 발생하는 런타임 에러를 잡아주는 Error Boundary 역할 (스크린샷 에러 방지)
    errorElement: <NotFoundPage />, 
    children: [
      {
        index: true,
        element: (
          <Suspense fallback={<LoadingFallback />}>
            <WorkspacePage />
          </Suspense>
        ),
      },
    ],
  },
  // 💡 [추가된 부분] 위에 정의된 주소 외의 모든 알 수 없는 주소(*)로 접근할 때 띄워줄 페이지
  {
    path: '*',
    element: <NotFoundPage />,
  },
]);