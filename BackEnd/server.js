import express from "express"
import { createServer } from "http"
import { Server } from "socket.io";
import { YSocketIO } from "y-socket.io/dist/server"
import path from "path";

const JUDGE0_LANGUAGES = {
    assembly: 45,
    bash: 46,
    basic: 47,
    c: 103,
    clojure: 86,
    cobol: 77,
    cpp: 105,
    csharp: 51,
    d: 56,
    dart: 90,
    elixir: 57,
    erlang: 58,
    fortran: 59,
    fsharp: 87,
    go: 107,
    groovy: 88,
    haskell: 61,
    java: 91,
    javascript: 102,
    kotlin: 111,
    lisp: 55,
    lua: 64,
    "objective-c": 79,
    objectivec: 79,
    ocaml: 65,
    octave: 66,
    pascal: 67,
    perl: 85,
    php: 98,
    plaintext: 43,
    prolog: 69,
    python: 109,
    r: 99,
    ruby: 72,
    rust: 108,
    scala: 112,
    shell: 46,
    sql: 82,
    swift: 83,
    typescript: 101,
    vb: 84,
};


// used only when ONLINECOMPILER_API_KEY is set, else Judge0 is used
const ONLINECOMPILER_LANGUAGES = {
    assembly: "nasm-3",
    bash: "bash-5.2",
    basic: "fbc-1.10",
    c: "gcc-15",
    clojure: "clojure-1.12",
    cobol: "gnucobol-3.2",
    cpp: "g++-15",
    csharp: "dotnet-csharp-10",
    d: "ldc-1.43",
    dart: "dart-3.13",
    elixir: "elixir-1.20",
    erlang: "erlang-29",
    fortran: "gfortran-15",
    fsharp: "dotnet-fsharp-10",
    go: "go-1.26",
    groovy: "groovy-6.0",
    haskell: "haskell-9.12",
    java: "openjdk-25",
    javascript: "nodejs-24",
    kotlin: "kotlin-2.4",
    lisp: "sbcl-2.6",
    lua: "lua-5.5",
    "objective-c": "clang-objc-21",
    objectivec: "clang-objc-21",
    ocaml: "ocaml-5.4",
    octave: "octave-11",
    pascal: "fpc-3.2",
    perl: "perl-5.44",
    php: "php-8.5",
    prolog: "swipl-10",
    python: "python-3.14",
    r: "r-4.6",
    ruby: "ruby-4.0",
    rust: "rust-1.93",
    scala: "scala-3.10",
    shell: "bash-5.2",
    sql: "sqlite-3",
    swift: "swift-6.4",
    typescript: "typescript-deno",
    vb: "dotnet-vbnet-10",
};


const server = express()
server.use(express.json())
server.use(express.static("public")) // to run the server and front end with docker we cant just run 2 server cause it req diff ports, we tend to 
// build frontend to a dist file with npm run build and then copy it to backend public file and use app.use middle ware to run the frontend along with it, npm
// run build tend to copy our full react server in just 2/3 files
const httpserver = createServer(server)

const io = new Server(httpserver, {
    cors: {
        origin: "*",
        methods: ["GET", "POST"]
    }

}) // IO FOR Y SOCKET

const ySocketIO = new YSocketIO(io)
ySocketIO.initialize() // setup complete


server.get("/health", (req, res) => {
    res.status(200).json({
        message: "yo",
        success: true
    })
})

server.get("/", (req, res) => {
    res.sendFile(path.resolve("public/", "index.html"));
})

server.get("/room", (req, res) => {
    res.sendFile(path.resolve("public/", "index.html"));
})

server.post("/run", async (req, res) => {
    const { language, code } = req.body;
    const languageId = JUDGE0_LANGUAGES[language];
    if (!languageId) {
        return res.status(400).json({
            output: `Execution not supported for "${language}".`,
            isError: true,
        });
    }
    try {
        const apiKey = process.env.ONLINECOMPILER_API_KEY;
        const compiler = ONLINECOMPILER_LANGUAGES[language];
        if (apiKey && compiler) {
            const response = await fetch("https://api.onlinecompiler.io/api/run-code-sync/", {
                method: "POST",
                headers: { "Content-Type": "application/json", "Authorization": apiKey },
                body: JSON.stringify({ compiler, code }),
            });
            if (!response.ok) {
                return res.status(502).json({
                    output: "Runner Unavailable",
                    error: "Runner Unavailable",
                    isError: true
                })
            }
            const data = await response.json();
            const output = (data.output || "") + (data.error || "");
            return res.json({
                output: output || "(No output)",
                isError: data.status !== "success",
            });
        }

        const response = await fetch("https://ce.judge0.com/submissions?base64_encoded=false&wait=true", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                language_id: languageId,
                source_code: code,
            }),
        });

        if(!response.ok){
            return res.status(502).json({
                output: "Runner Unavailable",
                error: "Runner Unavailable",
                isError: true
            })
        }
        const data = await response.json();
        const errorText = data.compile_output || data.stderr || "";
        const output = (data.stdout || "") + errorText;
        res.json({
            output: output || "(No output)",
            isError: Boolean(errorText),
        });
    } catch (err) {
        console.log(err)
        res.status(500).json({ output: "Failed to run code.", isError: true });
    }

})

httpserver.listen(3000, () => {
    console.log("Server Is Runing")
})