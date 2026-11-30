import './App.css'
import {Editor} from "@monaco-editor/react"
import { useRef,useMemo } from 'react'
import * as Y from "yjs"
import { SocketIOProvider } from 'y-socket.io'
import { MonacoBinding } from 'y-monaco' // this will help binding to the editor to send the changes to the diff users

function App() {
  const editorRef:any=useRef(null) // this will make a ref as editorRef which is used for storing values without re rendring unlike use state
  
  const ydoc =useMemo(()=>new Y.Doc(),[])
  const ytext=useMemo(()=>ydoc.getText("monaco"),[ydoc])
  // these 2 lines will put all the code which is in the editor in one single object in "ydoc" 
  const handelMount = (editor :any)=>{
    editorRef.current=editor // here editor is the value got by the mount which is the current thing user is writing

    const provider = new SocketIOProvider("http://localhost:3000","monaco",ydoc,{}) // build a connection b/w user and server as saves ydoc in a room monaco for server
    const Monaco=new MonacoBinding(ytext, editorRef.current.getModel(), new Set([editorRef.current]), provider.awareness);
    console.log(Monaco)
    alert(ytext+editorRef.current)
  } //is the bridge that glues Yjs and Monaco together so both stay in sync
    //MonacoBinding watches for keystrokes here and updates ytext (and updates the model when remote edits arrive).

  return (
    <main className='h-screen w-full bg-gray-950 flex gap-4 p-4'>
      <aside className='h-full w-1/4 bg-amber-50 rounded-md'></aside>
      <section className='w-3/4 bg-neutral-800 rounded-lg overflow-hidden '>
      <Editor
      height="100%"
      defaultLanguage='javascript'
      defaultValue='// some content'
      theme='vs-dark'
      onMount={handelMount}
      ></Editor>
      </section>
    </main>
  )
}

export default App
