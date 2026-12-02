import { Editor, useMonaco } from "@monaco-editor/react";
import { useEffect, useMemo, useRef, useState } from 'react';
import { Navigate } from 'react-router-dom';
import { MonacoBinding } from 'y-monaco'; // this will help binding to the editor to send the changes to the diff users
import { SocketIOProvider } from 'y-socket.io';
import * as Y from "yjs";
import '../App.css';
import axios from "axios";

function App() {
    const [showCursors, setShowCursors] = useState(true);
    const hex: any = new URLSearchParams(window.location.search).get("id") || null
    const ydoc = useMemo(() => new Y.Doc(), [])
    const ytext = useMemo(() => ydoc.getText(hex), [ydoc]) // This just creates/gets the "monaco" text slot inside your local ydoc
    // Yjs doesn't actually diff two full documents—it records each edit as a small CRDT update with a unique ID and merges updates directly
    const provider = useMemo(() => new SocketIOProvider("/", hex, ydoc, {}), [ydoc, hex]) //we use usememo so it doesnt produce new provider every render
    // build a connection b/w user and server as saves ydoc in a room monaco for server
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
    const handelMount = (editor: any) => {
        editorRef.current = editor // s the Monaco editor instance (the controller object),
        new MonacoBinding(ytext, editorRef.current.getModel(), new Set([editorRef.current]), provider.awareness);
        //is the bridge that glues Yjs and Monaco together so both stay in sync
        //MonacoBinding watches for keystrokes here and updates ytext (and updates the model when remote edits arrive).
    }

    // ========================HANDELS CHANGE OF LANG=========================

    const ymeta = useMemo(() => ydoc.getMap("meta"), [ydoc]);
    useEffect(() => {
        const handleMetaChange = () => {
            const sharedLang = ymeta.get("lang") as string | undefined;
            if (sharedLang) setlang(sharedLang);
        };
        handleMetaChange(); // sync if joining late
        ymeta.observe(handleMetaChange);
        return () => ymeta.unobserve(handleMetaChange);
    }, [ymeta]);

    //  ------------------------------=======================-----------------------------------=====================================------------------------

    const [showOutput, setShowOutput] = useState(false);
    const [outputHeight, setOutputHeight] = useState(192);
    const isResizingOutput = useRef(false);
    const [output, setOutput] = useState("");
    const [isRunning, setIsRunning] = useState(false);
    const [isError, setIsError] = useState(false);

    useEffect(() => {
        const handleMouseMove = (e: MouseEvent) => {
            if (!isResizingOutput.current) return;
            const newHeight = Math.min(Math.max(window.innerHeight - e.clientY, 80), 500);
            setOutputHeight(newHeight);
        };
        const handleMouseUp = () => {
            isResizingOutput.current = false;
        };
        window.addEventListener("mousemove", handleMouseMove);
        window.addEventListener("mouseup", handleMouseUp);
        return () => {
            window.removeEventListener("mousemove", handleMouseMove);
            window.removeEventListener("mouseup", handleMouseUp);
        };
    }, []);

    // above code for output screen and to make it slideable

    const handleRunCode = async () => {
        if (!editorRef.current) return;
        setShowOutput(true);
        setIsRunning(true);
        setIsError(false);

        try {
            const res = await axios.post("/run", {
                language: lang,
                code: editorRef.current.getValue(),
            });
            setOutput(res.data.output);
            setIsError(res.data.isError);
        } catch (err: any) {
            setOutput(err.response?.data?.output || "Error connecting to server.");
            setIsError(true);
        } finally {
            setIsRunning(false);
        }
    };

    useEffect(() => {
        if (username) {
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
                            ymeta.set("lang", newLang);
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
                        onClick={() => setShowCursors((prev) => !prev)}
                        className={`px-3 py-2 rounded-lg text-sm font-semibold border transition cursor-pointer whitespace-nowrap shrink-0 ${showCursors
                            ? "bg-amber-50 text-gray-950 border-amber-50 hover:bg-amber-200"
                            : "bg-gray-800 text-gray-300 border-gray-700 hover:bg-gray-700"
                            }`}
                    >
                        {showCursors ? "Cursors: On" : "Cursors: Off"}
                    </button>
                    <button
                        onClick={() => undoManagerRef.current?.undo()}
                        className="px-3 py-2 rounded-lg bg-amber-50 text-gray-950 text-sm font-semibold hover:bg-amber-200 active:scale-95 transition cursor-pointer whitespace-nowrap shrink-0"
                    >
                        ↺ Universal Undo
                    </button>
                    <button
                        onClick={handleRunCode}
                        disabled={isRunning}
                        className="px-3 py-2 rounded-lg bg-emerald-500 text-gray-950 text-sm font-bold hover:bg-emerald-400 active:scale-95 transition cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-50"
                    >
                        {isRunning ? "Running..." : "▶ Run"}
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
                <section className={`flex-1 min-h-0 flex flex-col bg-neutral-800 rounded-lg overflow-hidden ${!showCursors ? "hide-remote-cursors" : ""}`}>
                    <div className="flex-1 min-h-0">
                        <Editor
                            className="YES"
                            height="100%"
                            language={lang}
                            defaultValue="// some content"
                            theme="vs-dark"
                            onMount={handelMount}
                        />
                    </div>
                    <div
                        style={{ height: showOutput ? `${outputHeight}px` : "0px" }}
                        className={`bg-gray-950 flex flex-col overflow-hidden ${showOutput ? "border-t border-gray-700" : "border-t-0"}`}
                    >
                        <div
                            onMouseDown={() => { isResizingOutput.current = true; }}
                            className="h-1.5 w-full cursor-ns-resize bg-gray-800 hover:bg-amber-400 transition-colors shrink-0"
                        />
                        <div className="flex items-center justify-between px-4 py-1.5 bg-gray-900 border-b border-gray-800 text-xs uppercase tracking-wider text-gray-400 shrink-0">
                            <span>Output</span>
                            <button
                                onClick={() => setShowOutput(false)}
                                className="text-gray-400 hover:text-white cursor-pointer"
                            >
                                ✕
                            </button>
                        </div>
                        <pre className={`flex-1 p-4 overflow-auto text-sm font-mono whitespace-pre-wrap ${isError ? "text-red-400" : "text-gray-200"}`}>
                            {isRunning ? "Executing..." : output}
                        </pre>
                    </div>
                </section>
            </main>
        </div>
    )
}

export default App
