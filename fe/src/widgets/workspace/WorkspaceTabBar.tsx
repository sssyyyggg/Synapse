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
    <div className="h-10 bg-[#e0e0e0] border-b border-[#d4d4d4] flex items-end px-4 space-x-1">
      {tabs.map((tab) => (
        <div
          key={tab.id}
          onClick={() => onTabSelect(tab.id)}
          className={`flex items-center space-x-2 px-6 py-2 text-xs cursor-pointer rounded-t-sm transition-colors ${
            activeTab === tab.id
              ? 'bg-white text-black font-medium border-t border-x border-[#d4d4d4]'
              : 'text-gray-500 hover:text-black hover:bg-[#d5d5d5] translate-y-[1px]'
          }`}
        >
          <span>{tab.label}</span>
          {tab.id !== 'graph' && onTabClose && (
            <button 
              onClick={(e) => onTabClose(tab.id, e)}
              className="p-0.5 rounded-full text-gray-400 hover:text-black hover:bg-gray-200 transition-colors"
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
