import './App.css'
import { Editor, useMonaco } from "@monaco-editor/react"
import { useRef, useMemo, useState, useEffect } from 'react'
import * as Y from "yjs"
import { SocketIOProvider } from 'y-socket.io'
import { MonacoBinding } from 'y-monaco' // this will help binding to the editor to send the changes to the diff users


function App() {
  const monaco = useMonaco();
  const undoManagerRef = useRef<Y.UndoManager | null>(null); // creates a univeral undo ref 
  const languages = useMemo(() => {
    return monaco ? monaco.languages.getLanguages() : [];
  }, [monaco]);
  const [lang, setlang] = useState("javascript") // passed lang to editor
  useEffect(() => {
    if (monaco && editorRef.current) {
      monaco.editor.setModelLanguage(editorRef.current.getModel(), lang);
    }
  }, [lang])
  const [username, setuser] = useState(() => {
    return new URLSearchParams(window.location.search).get("username") || "" //this will get username stored in url
  })
  const [users, setUsers] = useState<{ username: string }[]>([]);
  const editorRef: any = useRef(null) // this will make a ref as editorRef which is used for storing values without re rendring unlike use state
  const ydoc = useMemo(() => new Y.Doc(), [])
  const ytext = useMemo(() => ydoc.getText("monaco"), [ydoc]) // This just creates/gets the "monaco" text slot inside your local ydoc
  // Yjs doesn't actually diff two full documents—it records each edit as a small CRDT update with a unique ID and merges updates directly
  const handelMount = (editor: any) => {
    editorRef.current = editor // s the Monaco editor instance (the controller object),
    new MonacoBinding(ytext, editorRef.current.getModel(), new Set([editorRef.current]));
    //is the bridge that glues Yjs and Monaco together so both stay in sync
    //MonacoBinding watches for keystrokes here and updates ytext (and updates the model when remote edits arrive).
  }

  useEffect(() => {
    if (username) {
      const provider = new SocketIOProvider("/", "monaco", ydoc, {}) // build a connection b/w user and server as saves ydoc in a room monaco for server
      // is what actually syncs ydoc with other users over the server. Because everyone uses the same key name ("monaco"), whatever other users write 
      // into their "monaco" Y.Text gets merged into your ytext automatically.
      provider.awareness.setLocalStateField("user", { username })
      undoManagerRef.current = new Y.UndoManager(ytext, {
        trackedOrigins: new Set([provider].filter(Boolean)),
      });
      const updateUsers = () => {
        const states = Array.from(provider.awareness.getStates().values());
        setUsers(
          states
            .map((state) => state.user)
            .filter((user) => Boolean(user?.username))
        );
      };
      provider.awareness.on("change", updateUsers); // event listener
      //It means: "Whenever someone joins, leaves, or updates their info in awareness, run the function inside."
      updateUsers();
      //will set the usernames in the provider so that it can be accessed at any windows

      function handelBeforeUnload() {
        provider.awareness.setLocalStateField("user", null)
      }
      window.addEventListener("beforeunload", handelBeforeUnload)
      // so that the user does not have to re enter the name everytime the page is reloaded
      return () => {
        provider.disconnect()
        window.removeEventListener("beforeunload", handelBeforeUnload)
      }
    }
  }, [
    username
  ])

  const handelJoin = (e: any) => {
    e.preventDefault()
    setuser(e.target.username.value)
    window.history.pushState({}, "", "?username=" + e.target.username.value) //this will set username to the url like ?username=...
  }

  if (!username) {
    return (
      <main className="h-screen w-full bg-gray-950 flex gap-4 p-4 items-center justify-center" >
        <form onSubmit={handelJoin}>
          <div className="flex flex-col gap-4">
            <input
              type="text"
              placeholder="Enter your username"
              className="p-2 rounded-lg bg-gray-800 text-white"
              name='username'
            ></input>
            <button
              className="p-2 rounded-lgbg-amber-50 bg-amber-50 text-gray-950 font-bold rounded-md overflow-hidden"
            >
              Join
            </button>
          </div>
        </form>
      </main>
    )
  }

  return (
    <>
      <div className="w-full bg-gray-950 text-white p-4 border-b border-gray-300 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <label
            htmlFor="language"
            className="text-lg font-semibold text-white"
          >
            Language
          </label>
          <select
            id="language"
            value={lang}
            onChange={(e) => {
              const newLang = e.target.value;
              setlang(newLang);
              if (monaco && editorRef.current) {
                monaco.editor.setModelLanguage(editorRef.current.getModel(), newLang);
              }
            }}
            className="w-44 p-2 rounded-lg bg-gray-800 text-white border border-gray-700 focus:outline-none cursor-pointer"
          >
            {languages.map((l) => (
              <option key={l.id} value={l.id}>
                {l.aliases?.[0] || l.id}
              </option>
            ))}
          </select>
        </div>

        <button
          onClick={() => undoManagerRef.current?.undo()}
          className="px-4 py-2 rounded-lg bg-amber-50 text-gray-950 font-semibold hover:bg-amber-200 active:scale-95 transition cursor-pointer"
        >
          ↺ Universal Undo
        </button>
      </div>

      <main className='h-screen w-full bg-gray-950 flex gap-4 p-4'>
        <aside className='h-full w-1/4 bg-amber-50 rounded-md'>
          <h2 className="text-2xl font-bold p-4 border-b border-gray-300">Users</h2>
          <ul className="p-4 rounded-2xl overflow-hidden">
            {users.map((user, index) => (
              <li key={index} className="p-4 bg-gray-800 text-white rounded mb-2 overflow-hidden">
                {user.username}
              </li>
            ))}
          </ul>
        </aside>
        <section className='w-3/4 bg-neutral-800 rounded-lg overflow-hidden '>
          <Editor
            className='YES'
            height="100%"
            language={lang}
            defaultValue='// some content'
            theme='vs-dark'
            onMount={handelMount}
          ></Editor>
        </section>
      </main>
    </>
  )
}

export default App
