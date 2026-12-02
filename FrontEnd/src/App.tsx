import { Routes, Route } from "react-router-dom";
import Home from "./home/Home";
import Editor from "./editor/Editor";

function App() {
  return (
    <Routes>
      <Route
          path="/"
          element={<Home></Home>}
        />
      <Route
          path="/room"
          element={<Editor></Editor>}
        />

    </Routes>
  )
}

export default App
