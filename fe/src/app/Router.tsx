import { createBrowserRouter } from 'react-router-dom';
import { lazy, Suspense } from 'react';
import MainLayout from '@/widgets/layout/MainLayout';
import ProtectedRoute from './ProtectedRoute';

// 거대한 라이브러리가 포함된 페이지들을 로드 시점에 분할(Code Splitting)하여 다운로드
const LandingPage = lazy(() => import('@/pages/LandingPage'));
const WorkspacePage = lazy(() => import('@/pages/WorkspacePage'));
const OAuth2RedirectHandler = lazy(() => import('@/pages/OAuth2RedirectHandler'));
const PasswordResetPage = lazy(() => import('@/pages/PasswordResetPage'));
// 💡 [추가] NotFoundPage를 lazy로 안전하게 로드
const NotFoundPage = lazy(() => import('@/pages/NotFoundPage')); 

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
    // 💡 [추가] /app 내부에서 런타임 에러가 발생해도 검은 화면 대신 404(에러) 페이지를 띄움
    errorElement: (
      <Suspense fallback={<LoadingFallback />}>
        <NotFoundPage />
      </Suspense>
    ),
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
  // 💡 [추가] 위의 경로들에 해당하지 않는 이상한 주소로 접속했을 때 404 페이지로 연결
  {
    path: '*',
    element: (
      <Suspense fallback={<LoadingFallback />}>
        <NotFoundPage />
      </Suspense>
    ),
  },
]);