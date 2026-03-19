import { createBrowserRouter } from 'react-router-dom';
import MainLayout from '@/widgets/layout/MainLayout';
import LandingPage from '@/pages/LandingPage';
import WorkspacePage from '@/pages/WorkspacePage';

export const router = createBrowserRouter([
  {
    path: '/',
    element: <LandingPage />,
  },
  {
    path: '/app',
    element: <MainLayout />,
    children: [
      {
        index: true,
        element: <WorkspacePage />,
      },
    ],
  },
]);
