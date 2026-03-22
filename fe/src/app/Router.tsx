import { createBrowserRouter } from 'react-router-dom';
import { lazy, Suspense } from 'react';
import MainLayout from '@/widgets/layout/MainLayout';
import ProtectedRoute from './ProtectedRoute';

// 거대한 라이브러리가 포함된 페이지들을 로드 시점에 분할(Code Splitting)하여 다운로드
const LandingPage = lazy(() => import('@/pages/LandingPage'));
const WorkspacePage = lazy(() => import('@/pages/WorkspacePage'));
const OAuth2RedirectHandler = lazy(() => import('@/pages/OAuth2RedirectHandler'));

// 페이지 로딩 시 띄워줄 fallback UI
const LoadingFallback = () => (
  <div className="h-screen w-full flex items-center justify-center bg-black text-white text-sm">
    우주를 불러오는 중...
  </div>
);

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
    path: '/app',
    element: (
      <ProtectedRoute>
        <MainLayout />
      </ProtectedRoute>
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
]);
