import { Editor, useMonaco } from "@monaco-editor/react";
import { useEffect, useMemo, useRef, useState } from 'react';
import { Navigate } from 'react-router-dom';
import { MonacoBinding } from 'y-monaco'; // this will help binding to the editor to send the changes to the diff users
import { SocketIOProvider } from 'y-socket.io';
import * as Y from "yjs";
import '../App.css';

function App() {
    const hex: any = new URLSearchParams(window.location.search).get("id") || null
    const [copied, setCopied] = useState(false);
    const roomLink = `${window.location.origin}/room?id=${hex}`;

    const handleCopy = () => {
        navigator.clipboard.writeText(roomLink);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
    };
    //HAndles Copying of Room link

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
    const [sidebarState, setSidebarState] = useState<0 | 1 | 2>(0); // 0: full, 1: half, 2: hidden
    const editorRef: any = useRef(null) // this will make a ref as editorRef which is used for storing values without re rendring unlike use state
    const ydoc = useMemo(() => new Y.Doc(), [])
    const ytext = useMemo(() => ydoc.getText(hex), [ydoc]) // This just creates/gets the "monaco" text slot inside your local ydoc
    // Yjs doesn't actually diff two full documents—it records each edit as a small CRDT update with a unique ID and merges updates directly
    const handelMount = (editor: any) => {
        editorRef.current = editor // s the Monaco editor instance (the controller object),
        new MonacoBinding(ytext, editorRef.current.getModel(), new Set([editorRef.current]));
        //is the bridge that glues Yjs and Monaco together so both stay in sync
        //MonacoBinding watches for keystrokes here and updates ytext (and updates the model when remote edits arrive).
    }

    useEffect(() => {
        if (username) {
            const provider = new SocketIOProvider("/", hex, ydoc, {}) // build a connection b/w user and server as saves ydoc in a room monaco for server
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
        const url = new URL(window.location.href)
        url.searchParams.set("username", e.target.username.value) //this will set username to the url like ?username=...
    }
    if (!hex) {
        return <Navigate to="/" />
    }
    if (!username) {
        return (
            <main className="h-screen w-full bg-gray-950 flex gap-4 p-4 items-center justify-center" >
                <form onSubmit={handelJoin}>
                    <div className="flex flex-col gap-4">
                        <input
                            type="text"
                            placeholder="Enter your username"
                            className="p-2 rounded-lg bg-gray-800 w-100 text-white"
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
        <div className="h-screen w-full bg-gray-950 flex flex-col overflow-hidden">
            <div className="w-full bg-gray-950 text-white p-3 md:p-4 border-b border-gray-800 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2 sm:gap-3">
                    <button
                        onClick={() => setSidebarState((prev) => ((prev + 1) % 3) as 0 | 1 | 2)}
                        className="px-3 py-2 rounded-lg bg-gray-800 text-white text-sm border border-gray-700 hover:bg-gray-700 transition cursor-pointer whitespace-nowrap"
                    >
                        {sidebarState === 0 ? "◀ Users (Full)" : sidebarState === 1 ? "◀ Users (Half)" : "▶ Users"}
                    </button>
                    <label
                        htmlFor="language"
                        className="hidden sm:inline text-base font-semibold text-white"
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
                        className="w-36 sm:w-44 p-2 rounded-lg bg-gray-800 text-white text-sm border border-gray-700 focus:outline-none cursor-pointer"
                    >
                        {languages.map((l) => (
                            <option key={l.id} value={l.id}>
                                {l.aliases?.[0] || l.id}
                            </option>
                        ))}
                    </select>
                </div>

                <div className="flex flex-wrap items-center gap-2 sm:gap-3 md:ml-auto">
                    <div className="flex items-center gap-2 bg-gray-900 border border-gray-700 rounded-lg px-2.5 py-1.5 min-w-0">
                        <span className="text-xs sm:text-sm text-gray-300 truncate max-w-32 sm:max-w-52">
                            {roomLink}
                        </span>
                        <button
                            onClick={handleCopy}
                            className="px-2.5 py-1 rounded-md bg-amber-50 text-gray-950 text-xs sm:text-sm font-semibold hover:bg-amber-200 active:scale-95 transition cursor-pointer whitespace-nowrap shrink-0"
                        >
                            {copied ? "Copied!" : "Copy Link"}
                        </button>
                    </div>
                    <button
                        onClick={() => undoManagerRef.current?.undo()}
                        className="px-3 py-2 rounded-lg bg-amber-50 text-gray-950 text-sm font-semibold hover:bg-amber-200 active:scale-95 transition cursor-pointer whitespace-nowrap shrink-0"
                    >
                        ↺ Universal Undo
                    </button>
                </div>
            </div>

            <main className={`flex-1 min-h-0 w-full bg-gray-950 flex flex-col md:flex-row p-3 md:p-4 ${sidebarState !== 2 ? 'gap-3 md:gap-4' : 'gap-0'}`}>
                <aside className={`bg-amber-50 rounded-md transition-all duration-300 overflow-y-auto overflow-x-hidden ${sidebarState === 0 ? 'w-full h-44 md:h-full md:w-1/4' : sidebarState === 1 ? 'w-full h-28 md:h-full md:w-56' : 'w-0 h-0 md:h-full'}`}>
                    <h2 className="text-xl md:text-2xl font-bold p-3 md:p-4 border-b border-gray-300">Users</h2>
                    <ul className="p-3 md:p-4">
                        {users.map((user, index) => (
                            <li key={index} className="p-3 bg-gray-800 text-white rounded mb-2 truncate">
                                {user.username}
                            </li>
                        ))}
                    </ul>
                </aside>
                <section className='flex-1 min-h-0 bg-neutral-800 rounded-lg overflow-hidden'>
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
        </div>
    )
}

export default App
