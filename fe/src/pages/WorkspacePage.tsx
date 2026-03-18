const WorkspacePage = () => {
  return (
    <div className="w-full h-full flex flex-col">
      {/* Top Tab Bar Placeholder */}
      <div className="h-10 bg-black/40 border-b border-white/10 flex items-center px-2 space-x-1">
        <div className="px-4 py-1.5 text-xs text-white bg-white/10 rounded-t cursor-pointer border-b-2 border-stellar-blue">
          Graph
        </div>
        <div className="px-4 py-1.5 text-xs text-gray-400 hover:text-white cursor-pointer transition-colors">
          note1
        </div>
        <div className="px-4 py-1.5 text-xs text-gray-400 hover:text-white cursor-pointer transition-colors">
          note2
        </div>
      </div>

      {/* Main Content Area Placeholder: Graph + Insight Panel */}
      <div className="flex-1 relative">
        {/* Background Grid and Stars placeholder */}
        <div className="absolute inset-0 bg-[url('data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSI0MCIgaGVpZ2h0PSI0MCI+PHBhdGggZD0iTTQwIDBMMCAwIDAgNDAiIGZpbGw9Im5vbmUiIHN0cm9rZT0icmdiYSgyNTUsIDI1NSwgMjU1LCAwLjA1KSIgc3Ryb2tlLXdpZHRoPSIxIi8+PC9zdmc+')] opacity-20"></div>

        {/* Central Constellation Placeholder */}
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
          <div className="text-center">
            <div className="w-32 h-32 rounded-full border-2 border-stellar-blue border-dashed glow-effect flex items-center justify-center animate-pulse mx-auto mb-4">
              <span className="text-stellar-blue text-xs font-mono">D3 Graph Area</span>
            </div>
            <p className="text-gray-500 text-sm">Waiting for ForceGraph Component</p>
          </div>
        </div>

        {/* LLM Insights Panel Placeholder (Right Side) */}
        <div className="absolute top-4 right-4 w-72 bg-space-light/80 backdrop-blur-md border border-white/10 rounded-lg p-4 shadow-2xl">
          <h3 className="text-sm font-semibold mb-3 text-white">LLM Insights</h3>
          
          <div className="bg-black/50 border border-white/5 rounded p-3 mb-4">
            <div className="flex items-start space-x-2">
              <div className="mt-1 w-4 h-4 shrink-0 rounded bg-stellar-blue flex items-center justify-center text-[8px]">✨</div>
              <p className="text-xs text-gray-300 leading-relaxed">
                Summary: Select a node to view AI-generated insights and connections across your mapped ideas.
              </p>
            </div>
          </div>

          <div className="space-y-4">
            <div>
              <div className="flex justify-between mb-1">
                <span className="text-[10px] text-gray-400 uppercase tracking-wider">Selected Note</span>
              </div>
              <div className="h-1 bg-white/10 rounded overflow-hidden">
                 <div className="w-1/3 h-full bg-stellar-blue glow-effect"></div>
              </div>
            </div>
            
            <div>
               <div className="flex justify-between mb-1">
                <span className="text-[10px] text-gray-400 uppercase tracking-wider">Similarity Threshold</span>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <button className="text-xs bg-white/5 hover:bg-white/10 border border-white/10 rounded py-1.5 transition-colors">Acknowledge</button>
                <button className="text-xs bg-white/5 hover:bg-white/10 border border-white/10 rounded py-1.5 transition-colors">Recognized</button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default WorkspacePage;
