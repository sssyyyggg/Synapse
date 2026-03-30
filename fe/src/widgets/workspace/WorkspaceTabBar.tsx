import React from 'react';

interface Tab {
  id: string;
  label: string;
}

interface WorkspaceTabBarProps {
  tabs: Tab[];
  activeTab: string;
  onTabSelect: (tabId: string) => void;
  onTabClose?: (tabId: string, e: React.MouseEvent) => void;
}

const WorkspaceTabBar: React.FC<WorkspaceTabBarProps> = ({ tabs, activeTab, onTabSelect, onTabClose }) => {
  return (
    <div className="h-10 bg-[#0f172a]/95 backdrop-blur-sm border-b border-[#1e293b] flex items-end px-4 space-x-1 z-10 relative shadow-md">
      {tabs.map((tab) => (
        <div
          key={tab.id}
          onClick={() => onTabSelect(tab.id)}
          className={`flex items-center justify-between px-5 py-2 text-[13px] cursor-pointer rounded-t-lg transition-all border border-b-0 min-w-[120px] ${
            activeTab === tab.id
              ? 'bg-gradient-to-b from-[#1e293b] to-transparent text-blue-300 font-semibold border-[#334155] shadow-[0_-4px_15px_rgba(59,130,246,0.15)] relative z-10'
              : 'bg-transparent text-slate-500 border-transparent hover:text-slate-300 hover:bg-[#1e293b]/50 translate-y-[1px]'
          }`}
        >
          <span className="truncate tracking-wide">{tab.label}</span>
          {tab.id !== 'graph' && onTabClose && (
            <button 
              onClick={(e) => onTabClose(tab.id, e)}
              className="p-0.5 rounded-full text-slate-500 hover:text-red-400 hover:bg-slate-700/50 transition-colors ml-2 shrink-0"
              title="Close tab"
            >
              <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
            </button>
          )}
        </div>
      ))}
    </div>
  );
};

export default WorkspaceTabBar;
