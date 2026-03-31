import { FiSettings, FiFolder, FiFileText } from 'react-icons/fi';

const Sidebar = () => {
  return (
    <aside className="w-64 bg-space-light/50 border-r border-white/10 flex flex-col h-full">
      {/* Profile Section */}
      <div className="p-4 border-b border-white/10 flex items-center space-x-3">
        <div className="w-10 h-10 rounded-full bg-gray-600"></div>
        <div className="flex-1">
          <div className="h-4 bg-gray-500 rounded w-24 mb-1"></div>
          <div className="h-3 bg-gray-600 rounded w-16"></div>
        </div>
      </div>

      {/* Search */}
      <div className="p-4">
        <input
          type="text"
          placeholder="Search..."
          className="w-full bg-black/30 border border-white/20 rounded px-3 py-1.5 text-[22px] focus:outline-none focus:border-stellar-blue transition-colors"
        />
      </div>

      {/* Explorer Tree */}
      <div className="flex-1 overflow-y-auto px-4 py-2 space-y-1">
        <div className="text-[20px] text-gray-400 font-semibold mb-2 uppercase tracking-wider">Notes</div>

        {/* Mock Folders */}
        <div className="py-1">
          <div className="flex items-center space-x-2 text-gray-300 hover:text-white cursor-pointer px-2 py-1 rounded hover:bg-white/5 transition-colors">
            <FiFolder className="w-4 h-4 text-stellar-blue" />
            <span className="text-[22px]">Folder 1</span>
          </div>
          <div className="ml-4 border-l border-white/10 pl-2 space-y-1 mt-1">
            <div className="flex items-center space-x-2 text-gray-400 hover:text-white cursor-pointer px-2 py-1 rounded hover:bg-white/5 transition-colors">
              <FiFileText className="w-3.5 h-3.5" />
              <span className="text-[22px]">note1</span>
            </div>
            <div className="flex items-center space-x-2 text-gray-400 hover:text-white cursor-pointer px-2 py-1 rounded hover:bg-white/5 transition-colors">
              <FiFileText className="w-3.5 h-3.5" />
              <span className="text-[22px]">note2</span>
            </div>
          </div>
        </div>

        <div className="py-1 flex items-center space-x-2 text-gray-300 hover:text-white cursor-pointer px-2 py-1 rounded hover:bg-white/5 transition-colors">
          <FiFolder className="w-4 h-4 text-stellar-blue" />
          <span className="text-[22px]">Folder 2</span>
        </div>
      </div>

      {/* Settings Footer */}
      <div className="p-4 border-t border-white/10">
        <button className="flex items-center justify-center w-full space-x-2 text-gray-400 hover:text-white transition-colors">
          <FiSettings className="w-5 h-5" />
        </button>
      </div>
    </aside>
  );
};

export default Sidebar;
