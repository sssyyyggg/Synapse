import { Outlet } from 'react-router-dom';
import Sidebar from './Sidebar';

const MainLayout = () => {
  return (
    <div className="w-screen h-screen overflow-hidden flex bg-space-dark text-white">
      {/* Fixed Sidebar */}
      <Sidebar />
      
      {/* Main Workspace Area */}
      <main className="flex-1 flex flex-col relative overflow-hidden">
        <Outlet />
      </main>
    </div>
  );
};

export default MainLayout;
