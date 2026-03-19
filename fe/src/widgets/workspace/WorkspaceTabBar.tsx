import React from 'react';

interface Tab {
  id: string;
  label: string;
}

interface WorkspaceTabBarProps {
  tabs: Tab[];
  activeTab: string;
  onTabSelect: (tabId: string) => void;
}

const WorkspaceTabBar: React.FC<WorkspaceTabBarProps> = ({ tabs, activeTab, onTabSelect }) => {
  return (
    <div className="h-10 bg-[#e0e0e0] border-b border-[#d4d4d4] flex items-end px-4 space-x-1">
      {tabs.map((tab) => (
        <div
          key={tab.id}
          onClick={() => onTabSelect(tab.id)}
          className={`px-8 py-2 text-xs cursor-pointer rounded-t-sm transition-colors ${
            activeTab === tab.id
              ? 'bg-white text-black font-medium border-t border-x border-[#d4d4d4]'
              : 'text-gray-500 hover:text-black hover:bg-[#d5d5d5] translate-y-[1px]'
          }`}
        >
          {tab.label}
        </div>
      ))}
    </div>
  );
};

export default WorkspaceTabBar;
