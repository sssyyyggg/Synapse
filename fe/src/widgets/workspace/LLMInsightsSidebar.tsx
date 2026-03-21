import React from 'react';

const LLMInsightsSidebar: React.FC = () => {
  return (
    <div className="absolute right-0 top-0 bottom-0 w-[380px] pointer-events-none z-10 flex flex-col justify-start p-6">
      <div className="pointer-events-auto flex flex-col space-y-6 h-full mt-12 pr-4">
        
        {/* Header */}
        <div className="flex items-center justify-between">
          <h2 className="text-slate-100 font-semibold text-base tracking-wide flex-1 text-right">LLM Insights</h2>
        </div>

        {/* Insight Box */}
        <div className="bg-[#121929]/80 backdrop-blur-md border border-[#2a3655] rounded-xl p-4 flex items-start shadow-xl relative overflow-hidden">
          {/* Subtle glow effect inside the box */}
          <div className="absolute top-0 left-0 w-1/2 h-full bg-gradient-to-r from-blue-500/10 to-transparent"></div>
          
          <div className="w-5 h-5 text-blue-400 mt-1 mr-3 shrink-0 flex items-center justify-center relative z-10">
            <svg fill="currentColor" viewBox="0 0 20 20"><path fillRule="evenodd" d="M4 4a2 2 0 012-2h4.586A2 2 0 0112 2.586L15.414 6A2 2 0 0116 7.414V16a2 2 0 01-2 2H6a2 2 0 01-2-2V4zm2 6a1 1 0 011-1h6a1 1 0 110 2H7a1 1 0 01-1-1zm1 3a1 1 0 100 2h6a1 1 0 100-2H7z" clipRule="evenodd" /></svg>
          </div>
          <div className="flex-1 relative z-10">
            <h3 className="text-slate-300 text-[11px] font-bold uppercase tracking-wider mb-1.5">Personal Notes Analysis:</h3>
            <p className="text-slate-400 text-[12px] leading-relaxed font-light">
              <span className="text-blue-200 font-medium">[note3]</span> is the clear focal point, forming a significant cluster with high-similarity connections across 3 folders. This node represents a complex technical topic and has extensive linkages.
            </p>
          </div>
        </div>

        {/* Selected Note & Slider */}
        <div className="flex flex-col space-y-4">
          <div className="flex flex-col space-y-1">
            <h3 className="text-slate-400 text-xs font-medium uppercase tracking-wider">SELECTED NOTE:</h3>
            <p className="text-slate-200 text-sm">note3 (from Folder1)</p>
          </div>
          
          <div className="relative w-full h-8 flex items-center">
            {/* Slider Track */}
            <div className="absolute left-0 right-0 h-1 bg-slate-700/60 rounded-full"></div>
            {/* Slider Filled Track */}
            <div className="absolute left-0 w-3/4 h-1 bg-gradient-to-r from-blue-600 to-blue-400 rounded-full shadow-[0_0_10px_rgba(59,130,246,0.5)]"></div>
            {/* Slider Thumb */}
            <div className="absolute left-3/4 -ml-3 w-5 h-5 bg-[#0f172a] border-2 border-slate-400 rounded-full shadow-lg cursor-pointer hover:border-blue-400 hover:scale-110 transition-all"></div>
          </div>
        </div>

        {/* Threshold Section */}
        <div className="flex flex-col space-y-4 pt-2">
          <h3 className="text-slate-300 text-[13px] font-semibold tracking-wide">Similarity Threshold</h3>
          <h3 className="text-slate-300 text-[13px] font-semibold tracking-wide">Similarity Threshold</h3>
          
          {/* Tags */}
          <div className="flex flex-wrap gap-2.5 mt-2">
            {['Acknowledge', 'Recognized', 'Recognized Nodes', 'Experience'].map((tag, i) => (
              <button key={i} className="px-3.5 py-1.5 bg-[#1e293b]/60 hover:bg-[#2a3655]/80 text-slate-300 text-xs rounded-md border border-[#334155]/60 transition-colors backdrop-blur-sm">
                {tag}
              </button>
            ))}
          </div>
        </div>

      </div>
    </div>
  );
};

export default LLMInsightsSidebar;
