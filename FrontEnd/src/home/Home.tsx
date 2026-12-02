import '../App.css'
import { useNavigate } from 'react-router-dom';

function Home() {
  const navigate = useNavigate()
  const HandelCreateRoom = () => {
    const hex = crypto.randomUUID().replace(/-/g, '');
    alert(hex);
    navigate(`/room?id=${hex}`)
  }
  return (
    <div className=' bg-blue-100 h-screen'>
      <div className='justify-center flex p-100'>
        <button className="w-300 border-2 flex justify-center bg-gray-700 text-white cursor-pointer" onClick={HandelCreateRoom}>Create Room</button>
      </div>
    </div>
  )
}

export default Home
