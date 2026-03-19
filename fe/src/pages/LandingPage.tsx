import { useNavigate } from 'react-router-dom';

const LandingPage = () => {
  const navigate = useNavigate();

  const handleLogin = (e: React.FormEvent) => {
    e.preventDefault();
    navigate('/app');
  };

  return (
    <div className="min-h-screen bg-white flex flex-col items-center justify-center p-4 relative overflow-hidden">
      {/* Target UI 1-1: Light theme Landing Page with Telescope illustration */}
      
      <div className="absolute top-1/4 text-center z-10 w-full">
        <h2 className="text-xl font-semibold mb-1 text-black">Seed Your Next Step</h2>
        <h1 className="text-6xl font-black tracking-widest text-black">SYNAPSE</h1>
      </div>

      <div className="flex w-full max-w-4xl mt-32 relative z-10 items-center justify-between">
        
        {/* Placeholder for Telescope Illustration */}
        <div className="flex-1 flex justify-center mt-10">
          <div className="w-64 h-64 border-4 border-black border-dashed flex items-center justify-center text-black font-bold">
            [Telescope Image Here]
          </div>
        </div>

        {/* Login Form */}
        <div className="w-80 bg-white border border-gray-200 rounded-lg p-6 shadow-sm mr-10 relative">
          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label className="block text-xs text-gray-500 mb-1">Email</label>
              <input 
                type="email" 
                placeholder="Value" 
                className="w-full border border-gray-200 rounded px-3 py-2 text-sm focus:outline-none focus:border-black text-black"
                required
              />
            </div>
            <div>
              <label className="block text-xs text-gray-500 mb-1">Password</label>
              <input 
                type="password" 
                placeholder="Value" 
                className="w-full border border-gray-200 rounded px-3 py-2 text-sm focus:outline-none focus:border-black text-black"
                required
              />
            </div>
            <button 
              type="submit" 
              className="w-full bg-black text-white rounded py-2 text-sm font-medium hover:bg-gray-800 transition-colors"
            >
              Sign In
            </button>
            <div className="text-xs text-gray-500 underline cursor-pointer hover:text-black">
              Forgot password?
            </div>
          </form>
        </div>
      </div>
    </div>
  );
};

export default LandingPage;
