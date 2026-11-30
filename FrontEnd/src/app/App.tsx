import './App.css'
import {Editor} from "@monaco-editor/react"
import { useRef,useMemo } from 'react'
import * as Y from "yjs"
import { SocketIOProvider } from 'y-socket.io'
import { MonacoBinding } from 'y-monaco' // this will help binding to the editor to send the changes to the diff users

function App() {
  const editorRef:any=useRef(null) // this will make a ref as editorRef which is used for storing values without re rendring unlike use state
  
  const ydoc =useMemo(()=>new Y.Doc(),[])
  const ytext=useMemo(()=>ydoc.getText("monaco"),[ydoc]) // This just creates/gets the "monaco" text slot inside your local ydoc
  // Yjs doesn't actually diff two full documents—it records each edit as a small CRDT update with a unique ID and merges updates directly
  const handelMount = (editor :any)=>{
    editorRef.current=editor // s the Monaco editor instance (the controller object),

    const provider = new SocketIOProvider("http://localhost:3000","monaco",ydoc,{}) // build a connection b/w user and server as saves ydoc in a room monaco for server
    // is what actually syncs ydoc with other users over the server. Because everyone uses the same key name ("monaco"), whatever other users write 
    // into their "monaco" Y.Text gets merged into your ytext automatically.
    const Monaco=new MonacoBinding(ytext, editorRef.current.getModel(), new Set([editorRef.current]), provider.awareness);  // provider.awareness has all the info about the user
    //is the bridge that glues Yjs and Monaco together so both stay in sync
    //MonacoBinding watches for keystrokes here and updates ytext (and updates the model when remote edits arrive).
    console.log(Monaco)

  }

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
