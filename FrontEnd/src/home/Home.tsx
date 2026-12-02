import '../App.css'
import { useNavigate } from 'react-router-dom';

function Home() {
  const navigate = useNavigate()
  const HandelCreateRoom = () => {
    const hex = crypto.randomUUID().replace(/-/g, '');
    // alert(hex);
    navigate(`/room?id=${hex}`)
  }
  return (
    <main className="h-screen w-full bg-gray-950 flex flex-col items-center justify-center p-6">
      <div className="bg-gray-900 border border-gray-800 rounded-2xl p-10 flex flex-col items-center gap-6 shadow-2xl max-w-md w-full text-center">
        <div>
          <h1 className="text-3xl font-bold text-white tracking-tight">CodeSync</h1>
          <p className="text-gray-400 text-sm mt-2">Real-time collaborative code editor</p>
        </div>
        <button
          onClick={HandelCreateRoom}
          className="w-full py-3 px-6 rounded-xl bg-amber-50 text-gray-950 font-bold text-lg hover:bg-amber-200 active:scale-95 transition cursor-pointer"
        >
          Create Room
        </button>
      </div>
    </main>
  )
}

export default Home
