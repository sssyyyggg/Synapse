import { useNavigate } from 'react-router-dom';
import StarryBackground from '../shared/components/StarryBackground';

export default function NotFoundPage() {
  const navigate = useNavigate();

  return (
    <div className="w-full h-screen flex flex-col items-center justify-center bg-gradient-to-br from-[#030712] via-[#0f172a] to-[#1e1b4b] text-slate-200 relative overflow-hidden">
      
      {/* 1. 배경: 별무리 */}
      <div className="absolute inset-0 z-0">
        <StarryBackground />
      </div>

      {/* 2. 백그라운드 디자인 요소: 거대한 행성 궤도 (에셋 없이 CSS로만 구현) */}
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[600px] rounded-full border-[1px] border-slate-700/30 z-0" />
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[800px] h-[800px] rounded-full border-[1px] border-cyan-900/20 z-0" />
      
      {/* 💡 빛의 잔상 효과 */}
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[300px] h-[300px] bg-cyan-500/10 blur-[100px] rounded-full z-0 pointer-events-none" />

      {/* 3. 메인 컨텐츠 영역 (무중력 애니메이션 적용) */}
      <div className="z-10 flex flex-col items-center text-center px-4 animate-[float_6s_ease-in-out_infinite]">
        
        {/* 404 텍스트 */}
        <h1 className="text-[150px] md:text-[220px] font-black text-transparent bg-clip-text bg-gradient-to-b from-cyan-300 via-blue-500 to-indigo-900 drop-shadow-[0_0_35px_rgba(34,211,238,0.4)] leading-none mb-2 select-none tracking-tighter">
          404
        </h1>

        {/* 안내 문구 */}
        <div className="mb-12 space-y-3 z-10 bg-[#0f172a]/40 px-8 py-6 rounded-2xl backdrop-blur-sm border border-slate-800/50 shadow-2xl">
          <p className="text-xl md:text-2xl text-cyan-100 font-semibold tracking-wide">
            광활한 정보의 우주 속에서 길을 잃었군요..! 🛰️
          </p>
          <p className="text-md md:text-lg text-slate-400">
            존재하지 않는 차원이거나, 이미 수명이 다한 은하입니다. <br/> 
            안전을 위해 다시 자신의 은하로 궤도를 수정할까요?
          </p>
        </div>

        {/* 복귀 버튼 */}
        <button
          onClick={() => navigate('/app')}
          className="px-8 py-4 rounded-full border border-cyan-400/80 bg-[#0f172a]/90 shadow-[0_0_20px_rgba(34,211,238,0.3)] text-cyan-300 font-bold tracking-widest transition-all hover:bg-[#1e293b] hover:shadow-[0_0_30px_rgba(34,211,238,0.6)] hover:border-cyan-300 hover:scale-105 active:scale-95 group flex items-center gap-3"
        >
          <span>내 워크스페이스로 귀환하기</span>
          <svg className="w-5 h-5 group-hover:translate-x-2 transition-transform duration-300" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 7l5 5m0 0l-5 5m5-5H6" />
          </svg>
        </button>
      </div>

      {/* 💡 Tailwind 커스텀 애니메이션 (index.css나 global.css에 안 넣어도 작동하도록 inline 설정) */}
      <style>{`
        @keyframes float {
          0%, 100% { transform: translateY(0px); }
          50% { transform: translateY(-20px); }
        }
      `}</style>
    </div>
  );
}