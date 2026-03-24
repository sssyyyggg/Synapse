import React from 'react';
import ReactDOM from 'react-dom/client';
import { RouterProvider } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { router } from './Router';
import GlobalAlert from '@/shared/components/GlobalAlert';
import GlobalConfirm from '@/shared/components/GlobalConfirm';
import '@/index.css';

const queryClient = new QueryClient();

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.Fragment>
    <QueryClientProvider client={queryClient}>
      <GlobalAlert />
      <GlobalConfirm />
      <RouterProvider router={router} />
    </QueryClientProvider>
  </React.Fragment>
);
