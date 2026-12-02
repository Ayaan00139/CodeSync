import { Editor, useMonaco } from "@monaco-editor/react";
import { useEffect, useMemo, useRef, useState } from 'react';
import { Navigate } from 'react-router-dom';
import { MonacoBinding } from 'y-monaco'; // this will help binding to the editor to send the changes to the diff users
import { SocketIOProvider } from 'y-socket.io';
import * as Y from "yjs";
import '../App.css';
import axios from "axios";

const EXT_MAP: Record<string, string> = {
    javascript: "js",
    typescript: "ts",
    python: "py",
    cpp: "cpp",
    c: "c",
    java: "java",
    go: "go",
    rust: "rs",
    csharp: "cs",
    ruby: "rb",
    plaintext: "txt",
};

function App() {
    // ==========================HANDELS DOWNLOAD==========================================
    const handleDownload = () => {
        if (!editorRef.current || editorRef.current=="") return;
        const blob = new Blob([editorRef.current.getValue()], { type: "text/plain" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `code.${EXT_MAP[lang] || lang}`;
        a.click();
        URL.revokeObjectURL(url);
    };
    // ===================================================================================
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
    const bindingRef = useRef<MonacoBinding | null>(null);
    const handelMount = (editor: any) => {
        editorRef.current = editor // s the Monaco editor instance (the controller object),
        bindingRef.current?.destroy();
        bindingRef.current = new MonacoBinding(ytext, editorRef.current.getModel(), new Set([editorRef.current]), provider.awareness);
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
                bindingRef.current?.destroy();
                undoManagerRef.current?.destroy();
                provider.disconnect()
                window.removeEventListener("beforeunload", handelBeforeUnload)
            }
        }
    }, [
        username
    ])

    const handelJoin = (e: any) => {
        e.preventDefault()
        const name = e.target.username.value.trim();
        if (!name) return;
        setuser(name)
        const url = new URL(window.location.href)
        url.searchParams.set("username", name) //this will set username to the url like ?username=...
    }
    if (!hex) {
        return <Navigate to="/" />
    }
    if (!username) {
        return (
            <main className="relative min-h-screen w-full bg-gray-950 flex items-center justify-center p-6 overflow-hidden">
                <div className="pointer-events-none absolute -top-32 left-1/2 -translate-x-1/2 w-125 h-125 rounded-full bg-amber-500/10 blur-3xl" />

                <form
                    onSubmit={handelJoin}
                    className="relative bg-gray-900/90 backdrop-blur border border-gray-800 rounded-2xl p-8 sm:p-10 flex flex-col gap-5 shadow-2xl max-w-md w-full"
                >
                    <div className="text-center">
                        <span className="inline-block px-3 py-1 rounded-full bg-gray-800 border border-gray-700 text-xs font-mono text-amber-200 mb-3">
                            Room: {hex.slice(0, 8)}...
                        </span>
                        <h1 className="text-2xl sm:text-3xl font-bold text-white tracking-tight">
                            Join Session
                        </h1>
                        <p className="text-gray-400 text-sm mt-1">
                            Pick a display name to enter the editor
                        </p>
                    </div>

                    <div className="flex flex-col gap-3">
                        <input
                            type="text"
                            placeholder="Enter your username"
                            name="username"
                            autoFocus
                            className="w-full px-4 py-3 rounded-xl bg-gray-800 border border-gray-700 text-white placeholder-gray-500 focus:outline-none focus:border-amber-200"
                        />
                        <button
                            type="submit"
                            className="w-full py-3 rounded-xl bg-amber-50 text-gray-950 font-bold text-base hover:bg-amber-200 active:scale-95 transition cursor-pointer shadow-lg"
                        >
                            Join Room
                        </button>
                    </div>
                </form>
            </main>
        )
    }

    return (
        <div className="h-screen w-full bg-gray-950 flex flex-col overflow-hidden">
            <header className="w-full bg-gray-900/90 backdrop-blur text-white px-3 py-2.5 md:px-4 border-b border-gray-800 flex flex-wrap items-center justify-between gap-2.5">
                <div className="flex items-center gap-2 sm:gap-3">
                    <a
                        href="/"
                        className="hidden sm:flex items-center gap-2 pr-2 border-r border-gray-800 text-white font-bold tracking-tight hover:text-amber-200 transition"
                    >
                        <span className="px-1.5 py-0.5 rounded bg-amber-50/10 border border-amber-50/20 text-amber-200 font-mono text-xs">
                            &lt;/&gt;
                        </span>
                        <span className="text-sm">CodeSync</span>
                    </a>
                    <button
                        onClick={() => setSidebarState((prev) => ((prev + 1) % 3) as 0 | 1 | 2)}
                        className="px-3 py-1.5 rounded-lg bg-gray-800 text-gray-200 text-xs sm:text-sm font-medium border border-gray-700 hover:bg-gray-700 transition cursor-pointer whitespace-nowrap"
                    >
                        {sidebarState === 0 ? "◀ Users (Full)" : sidebarState === 1 ? "◀ Users (Half)" : "▶ Users"}
                    </button>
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
                        className="w-32 sm:w-40 px-2.5 py-1.5 rounded-lg bg-gray-800 text-gray-200 text-xs sm:text-sm border border-gray-700 focus:outline-none focus:border-amber-200 cursor-pointer"
                    >
                        {languages.map((l) => (
                            <option key={l.id} value={l.id}>
                                {l.aliases?.[0] || l.id}
                            </option>
                        ))}
                    </select>
                </div>

                <div className="flex flex-wrap items-center gap-2 md:ml-auto">
                    <div className="flex items-center gap-1.5 bg-gray-950/80 border border-gray-700 rounded-lg px-2 py-1 min-w-0">
                        <span className="text-xs text-gray-400 truncate max-w-28 sm:max-w-44 font-mono">
                            {roomLink}
                        </span>
                        <button
                            onClick={handleCopy}
                            className="px-2.5 py-1 rounded-md bg-amber-50 text-gray-950 text-xs font-semibold hover:bg-amber-200 active:scale-95 transition cursor-pointer whitespace-nowrap shrink-0"
                        >
                            {copied ? "Copied!" : "Copy Link"}
                        </button>
                    </div>
                    <button
                        onClick={() => setShowCursors((prev) => !prev)}
                        className={`px-3 py-1.5 rounded-lg text-xs sm:text-sm font-medium border transition cursor-pointer whitespace-nowrap shrink-0 ${showCursors
                            ? "bg-gray-800 text-amber-200 border-amber-50/30 hover:bg-gray-700"
                            : "bg-gray-800 text-gray-400 border-gray-700 hover:bg-gray-700"
                            }`}
                    >
                        {showCursors ? "Cursors: On" : "Cursors: Off"}
                    </button>
                    <button
                        onClick={() => undoManagerRef.current?.undo()}
                        className="px-3 py-1.5 rounded-lg bg-gray-800 text-gray-200 text-xs sm:text-sm font-medium border border-gray-700 hover:bg-gray-700 active:scale-95 transition cursor-pointer whitespace-nowrap shrink-0"
                    >
                        ↺ Undo Remote
                    </button>
                    <button
                        onClick={handleDownload}
                        className="px-3 py-1.5 rounded-lg bg-gray-800 text-gray-200 text-xs sm:text-sm font-medium border border-gray-700 hover:bg-gray-700 active:scale-95 transition cursor-pointer whitespace-nowrap shrink-0"
                    >
                        ⬇ Download
                    </button>
                    <button
                        onClick={handleRunCode}
                        disabled={isRunning}
                        className="px-3.5 py-1.5 rounded-lg bg-emerald-500 text-gray-950 text-xs sm:text-sm font-bold hover:bg-emerald-400 active:scale-95 transition cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-50"
                    >
                        {isRunning ? "Running..." : "▶ Run"}
                    </button>
                </div>
            </header>
            <main className={`flex-1 min-h-0 w-full bg-gray-950 flex flex-col md:flex-row p-3 md:p-4 ${sidebarState !== 2 ? 'gap-3 md:gap-4' : 'gap-0'}`}>
                <aside className={`bg-gray-900 rounded-lg transition-all duration-300 overflow-y-auto overflow-x-hidden ${sidebarState === 0 ? 'w-full h-44 md:h-full md:w-1/4 border border-gray-800' : sidebarState === 1 ? 'w-full h-28 md:h-full md:w-56 border border-gray-800' : 'w-0 h-0 md:h-full border-0'}`}>
                    <div className="flex items-center justify-between px-4 py-3 border-b border-gray-800">
                        <h2 className="text-sm font-semibold uppercase tracking-wider text-gray-300">Users</h2>
                        <span className="px-2 py-0.5 rounded-full text-xs font-semibold bg-amber-50/10 text-amber-200 border border-amber-50/20">
                            {users.length}
                        </span>
                    </div>
                    <ul className="p-3 space-y-2">
                        {users.map((user, index) => (
                            <li key={index} className="flex items-center gap-2.5 px-3 py-2.5 bg-gray-800/80 border border-gray-700/60 text-white rounded-lg">
                                <span className="w-2 h-2 rounded-full bg-emerald-400 shrink-0" />
                                <span className="w-6 h-6 rounded-full bg-amber-50/15 text-amber-200 text-xs font-bold flex items-center justify-center uppercase shrink-0">
                                    {user.username.charAt(0)}
                                </span>
                                <span className="text-sm font-medium truncate">
                                    {user.username}
                                </span>
                                {user.username === username && (
                                    <span className="ml-auto text-[11px] text-gray-400 shrink-0">(you)</span>
                                )}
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
