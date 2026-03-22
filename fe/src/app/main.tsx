import React from 'react';
import ReactDOM from 'react-dom/client';
import { RouterProvider } from 'react-router-dom';
import { router } from './Router';
import GlobalAlert from '@/shared/components/GlobalAlert';
import GlobalConfirm from '@/shared/components/GlobalConfirm';
import '@/index.css';

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.Fragment>
    <GlobalAlert />
    <GlobalConfirm />
    <RouterProvider router={router} />
  </React.Fragment>
);
