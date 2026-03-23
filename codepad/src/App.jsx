import { useState, useRef, useEffect, useCallback, useMemo } from "react";

const LANG_MAP = {
  js: "javascript", jsx: "javascript", ts: "typescript", tsx: "typescript",
  py: "python", html: "html", css: "css", json: "json", md: "markdown",
};
const LANG_COLOR = {
  javascript: "#f7df1e", typescript: "#3178c6", python: "#3776ab",
  html: "#e34c26", css: "#264de4", json: "#cbcb41", markdown: "#519aba",
};
const LANG_ICON = {
  javascript: "JS", typescript: "TS", python: "PY",
  html: "HT", css: "CS", json: "{}", markdown: "MD",
};
const DEFAULT_FILES = {
  javascript: `// JavaScript\nfunction greet(name) {\n  return \`Ahoj, \${name}! 👋\`;\n}\nconsole.log(greet("světe"));\n\nconst nums = [1,2,3,4,5];\nconst doubled = nums.map(n => n * 2);\nconsole.log("Doubled:", doubled);\n`,
  typescript: `// TypeScript\ninterface Person {\n  name: string;\n  age: number;\n}\nfunction greet(person: Person): string {\n  return \`Ahoj, \${person.name}! Je ti \${person.age} let.\`;\n}\nconst user: Person = { name: "Alice", age: 25 };\nconsole.log(greet(user));\n`,
  python: `# Python\ndef greet(name: str) -> str:\n    return f"Ahoj, {name}! 👋"\n\nprint(greet("světe"))\nnums = [1,2,3,4,5]\ndoubled = [n*2 for n in nums]\nprint("Doubled:", doubled)\n`,
  html: `<!DOCTYPE html>\n<html lang="cs">\n<head>\n  <meta charset="UTF-8">\n  <title>Projekt</title>\n  <style>\n    body{font-family:sans-serif;background:#1e1e2e;color:#cdd6f4;display:flex;justify-content:center;align-items:center;min-height:100vh;margin:0}\n    .card{background:rgba(137,180,250,.1);border:1px solid rgba(137,180,250,.3);border-radius:16px;padding:2rem 3rem;text-align:center}\n    h1{color:#89b4fa}\n    button{background:#89b4fa;color:#1e1e2e;border:none;padding:8px 20px;border-radius:8px;cursor:pointer;font-size:1rem;margin-top:1rem}\n  </style>\n</head>\n<body>\n  <div class="card">\n    <h1>Ahoj světe! 👋</h1>\n    <p>Moje první HTML stránka</p>\n    <button onclick="alert('Kliknuto!')">Klikni mě</button>\n  </div>\n</body>\n</html>`,
  css: `/* CSS Playground */\nbody {\n  margin: 0;\n  min-height: 100vh;\n  background: linear-gradient(135deg, #0f0f1a, #1a1a2e);\n  display: flex;\n  align-items: center;\n  justify-content: center;\n  font-family: 'Segoe UI', sans-serif;\n}\n.container {\n  text-align: center;\n  color: #e0e0ff;\n}\n.title {\n  font-size: 3rem;\n  background: linear-gradient(90deg, #667eea, #764ba2);\n  -webkit-background-clip: text;\n  -webkit-text-fill-color: transparent;\n}\n`,
};

const STARTER_PROJECTS = [
  {
    id: "proj_start",
    name: "Můj první projekt",
    created: Date.now(),
    files: [
      { id: "f_js", name: "main.js", content: DEFAULT_FILES.javascript },
      { id: "f_html", name: "index.html", content: DEFAULT_FILES.html },
      { id: "f_css", name: "style.css", content: DEFAULT_FILES.css },
    ],
    activeFileId: "f_js",
  },
];

// ─── TOKENIZER ───────────────────────────────────────────────────────────────
function tokenize(code, lang) {
  const tokens = [];
  const push = (type, value) => { if (value) tokens.push({ type, value }); };

  if (lang === "javascript" || lang === "typescript") {
    const KEYWORDS = new Set(["const","let","var","function","return","if","else","for","while","do","class","import","export","default","new","this","typeof","instanceof","null","undefined","true","false","async","await","try","catch","finally","throw","switch","case","break","continue","of","in","from","interface","type","extends","implements","public","private","protected","readonly","enum","abstract","static","super"]);
    const re = /(\/\/[^\n]*)|(\/\*[\s\S]*?\*\/)|(`(?:[^`\\]|\\.)*`)|("(?:[^"\\]|\\.)*")|('(?:[^'\\]|\\.)*')|(\b(?:0x[0-9a-fA-F]+|\d+\.?\d*)\b)|(\b[a-zA-Z_$][a-zA-Z0-9_$]*\b)|([=><!&|+\-*/%^~?:,.;{}()[\]])/g;
    let m, last = 0;
    while ((m = re.exec(code)) !== null) {
      if (m.index > last) push("plain", code.slice(last, m.index));
      const [full,cmt,cmt2,tmpl,s1,s2,num,word,op] = m;
      if (cmt||cmt2) push("comment", full);
      else if (tmpl||s1||s2) push("string", full);
      else if (num) push("number", full);
      else if (word) push(KEYWORDS.has(word) ? "keyword" : "ident", full);
      else push("op", full);
      last = re.lastIndex;
    }
    if (last < code.length) push("plain", code.slice(last));
  } else if (lang === "python") {
    const KEYWORDS = new Set(["def","class","return","if","elif","else","for","while","import","from","as","with","try","except","finally","raise","pass","break","continue","lambda","and","or","not","in","is","True","False","None","print","range","len","self","super"]);
    const re = /(#[^\n]*)|("""[\s\S]*?"""|'''[\s\S]*?'''|"[^"]*"|'[^']*')|(\b\d+\.?\d*\b)|(\b[a-zA-Z_]\w*\b)/g;
    let m, last = 0;
    while ((m = re.exec(code)) !== null) {
      if (m.index > last) push("plain", code.slice(last, m.index));
      const [full,cmt,str,num,word] = m;
      if (cmt) push("comment", full);
      else if (str) push("string", full);
      else if (num) push("number", full);
      else if (word) push(KEYWORDS.has(word) ? "keyword" : "ident", full);
      last = re.lastIndex;
    }
    if (last < code.length) push("plain", code.slice(last));
  } else if (lang === "html") {
    const re = /(<!--[\s\S]*?-->)|(<\/?[a-zA-Z][^>]*>)/g;
    let m, last = 0;
    while ((m = re.exec(code)) !== null) {
      if (m.index > last) push("plain", code.slice(last, m.index));
      push(m[1] ? "comment" : "tag", m[0]);
      last = re.lastIndex;
    }
    if (last < code.length) push("plain", code.slice(last));
  } else if (lang === "css") {
    const re = /(\/\*[\s\S]*?\*\/)|([.#:][a-zA-Z][a-zA-Z0-9_-]*|[a-zA-Z][a-zA-Z0-9_-]*\s*(?=\{))|([a-zA-Z-]+\s*(?=:))|(#[0-9a-fA-F]{3,8}|\b\d+\.?\d*(?:px|em|rem|%|vh|vw|s|ms|deg|fr)?)/g;
    let m, last = 0;
    while ((m = re.exec(code)) !== null) {
      if (m.index > last) push("plain", code.slice(last, m.index));
      const [full,cmt,sel,prop,val] = m;
      if (cmt) push("comment", full);
      else if (sel) push("keyword", full);
      else if (prop) push("ident", full);
      else if (val) push("number", full);
      last = re.lastIndex;
    }
    if (last < code.length) push("plain", code.slice(last));
  } else {
    push("plain", code);
  }
  return tokens;
}

const TC = { comment:"#6a9955",string:"#ce9178",template:"#ce9178",keyword:"#569cd6",number:"#b5cea8",tag:"#4ec9b0",regex:"#d16969",ident:"#dcdcaa",op:"#d4d4d4",plain:"#d4d4d4" };

function CodeLine({ line, lang, isError }) {
  const tokens = useMemo(() => tokenize(line || " ", lang), [line, lang]);
  return (
    <div style={{ display:"flex", minHeight:22, background: isError?"rgba(244,71,71,0.15)":"transparent", borderLeft: isError?"2px solid #f44747":"2px solid transparent" }}>
      {tokens.map((t,i) => <span key={i} style={{ color: TC[t.type]||"#d4d4d4" }}>{t.value}</span>)}
    </div>
  );
}

// ─── STORAGE ─────────────────────────────────────────────────────────────────
function loadProjects() {
  try { const r = localStorage.getItem("codepad_v2"); if (r) return JSON.parse(r); } catch {}
  return STARTER_PROJECTS;
}
function saveProjects(p) {
  try { localStorage.setItem("codepad_v2", JSON.stringify(p)); } catch {}
}
function uid() { return "id_" + Math.random().toString(36).slice(2); }

// ─── ZIP ─────────────────────────────────────────────────────────────────────
function crc32(buf) {
  const t = new Uint32Array(256);
  for (let i=0;i<256;i++){let c=i;for(let j=0;j<8;j++)c=(c&1)?0xedb88320^(c>>>1):c>>>1;t[i]=c;}
  let c=-1;
  for (let i=0;i<buf.length;i++) c=t[(c^buf[i])&0xff]^(c>>>8);
  return (c^-1)>>>0;
}
function u16(n){return[n&0xff,(n>>8)&0xff];}
function u32(n){return[n&0xff,(n>>8)&0xff,(n>>16)&0xff,(n>>24)&0xff];}
function buildZip(files) {
  const enc = new TextEncoder();
  const locals=[], centrals=[];
  let off=0;
  for (const f of files) {
    const nb=enc.encode(f.name), d=enc.encode(f.content), crc=crc32(d), sz=d.length;
    const local=[0x50,0x4b,0x03,0x04,20,0,0,0,0,0,0,0,0,0,...u32(crc),...u32(sz),...u32(sz),...u16(nb.length),0,0,...nb,...d];
    const central=[0x50,0x4b,0x01,0x02,20,0,20,0,0,0,0,0,0,0,0,0,...u32(crc),...u32(sz),...u32(sz),...u16(nb.length),0,0,0,0,0,0,0,0,0,0,...u32(off),...nb];
    locals.push(local); centrals.push(central); off+=local.length;
  }
  const cs=centrals.reduce((s,h)=>s+h.length,0);
  const eocd=[0x50,0x4b,0x05,0x06,0,0,0,0,...u16(files.length),...u16(files.length),...u32(cs),...u32(off),0,0];
  return new Uint8Array([...locals.flat(),...centrals.flat(),...eocd]);
}
function exportZip(project) {
  const files = project.files.map(f => ({ name: `${project.name}/${f.name}`, content: f.content }));
  const blob = new Blob([buildZip(files)], { type:"application/zip" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href=url; a.download=`${project.name}.zip`; a.click();
  setTimeout(()=>URL.revokeObjectURL(url),1000);
}

// ─── MAIN ────────────────────────────────────────────────────────────────────
export default function App() {
  const [projects, setProjects] = useState(loadProjects);
  const [activeProjectId, setActiveProjectId] = useState(() => loadProjects()[0]?.id);
  const [output, setOutput] = useState([]);
  const [isRunning, setIsRunning] = useState(false);
  const [outputOpen, setOutputOpen] = useState(false);
  const [showPreview, setShowPreview] = useState(false);
  const [errorLines, setErrorLines] = useState({});
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [renaming, setRenaming] = useState(null);
  const [renameVal, setRenameVal] = useState("");
  const [modal, setModal] = useState(null); // "newFile" | "newProject"
  const [modalVal, setModalVal] = useState("");
  const [importErr, setImportErr] = useState("");
  const textareaRef = useRef(null);
  const preRef = useRef(null);
  const pyodideRef = useRef(null);
  const pyLoadingRef = useRef(false);
  const fileInputRef = useRef(null);

  const activeProject = projects.find(p => p.id === activeProjectId);
  const activeFile = activeProject?.files.find(f => f.id === activeProject.activeFileId);
  const activeLang = activeFile ? (LANG_MAP[activeFile.name.split(".").pop()] || "plain") : "plain";
  const lines = activeFile?.content.split("\n") || [];
  const errLine = activeFile ? errorLines[activeFile.id] : null;
  const isHtmlCss = activeLang === "html" || activeLang === "css";

  useEffect(() => { saveProjects(projects); }, [projects]);

  const upd = useCallback((fn) => setProjects(prev => { const n=fn(prev); saveProjects(n); return n; }), []);

  const setContent = useCallback((content) => {
    upd(ps => ps.map(p => p.id!==activeProjectId ? p : { ...p, files: p.files.map(f => f.id===p.activeFileId ? {...f,content} : f) }));
  }, [activeProjectId, upd]);

  const setActiveFile = useCallback((id) => {
    upd(ps => ps.map(p => p.id!==activeProjectId ? p : {...p, activeFileId:id}));
    setOutput([]); setErrorLines({}); setOutputOpen(false); setShowPreview(false);
    setSidebarOpen(false);
  }, [activeProjectId, upd]);

  const syncScroll = () => {
    if (textareaRef.current && preRef.current) {
      preRef.current.scrollTop = textareaRef.current.scrollTop;
    }
  };

  const handleKeyDown = (e) => {
    if (e.key === "Tab") {
      e.preventDefault();
      const s=e.target.selectionStart, en=e.target.selectionEnd;
      setContent(activeFile.content.slice(0,s)+"  "+activeFile.content.slice(en));
      setTimeout(()=>{ if(textareaRef.current){textareaRef.current.selectionStart=textareaRef.current.selectionEnd=s+2;} },0);
    }
    if ((e.ctrlKey||e.metaKey) && e.key==="Enter") { e.preventDefault(); runCode(); }
  };

  const addLog = useCallback((text, type="log") => setOutput(p=>[...p,{text:String(text),type}]), []);

  const runCode = async () => {
    if (!activeFile) return;
    setIsRunning(true); setOutput([]); setErrorLines({});
    if (isHtmlCss) { setShowPreview(true); setOutputOpen(false); setIsRunning(false); return; }
    setOutputOpen(true); setShowPreview(false);
    if (activeLang==="python") await runPython(); else runJS();
    setIsRunning(false);
  };

  const runJS = () => {
    let code = activeFile.content;
    if (activeLang==="typescript") code = code.replace(/:\s*[A-Z][a-zA-Z<>\[\]|,\s]*(?=[,)=;{])/g,"").replace(/interface\s+\w+\s*\{[^}]*\}/gs,"");
    try {
      const logs = [];
      new Function("console", code)({
        log:(...a)=>logs.push({text:a.map(String).join(" "),type:"log"}),
        error:(...a)=>logs.push({text:a.map(String).join(" "),type:"error"}),
        warn:(...a)=>logs.push({text:a.map(String).join(" "),type:"warn"}),
        info:(...a)=>logs.push({text:a.map(String).join(" "),type:"info"}),
      });
      logs.forEach(l=>addLog(l.text,l.type));
      if (logs.length===0) addLog("✓ Kód proběhl bez výstupu","info");
    } catch(e) {
      addLog(`${e.name}: ${e.message}`,"error");
      const m=e.stack?.match(/<anonymous>:(\d+)/);
      if (m) setErrorLines(prev=>({...prev,[activeFile.id]:parseInt(m[1])-1}));
    }
  };

  const runPython = async () => {
    if (!pyodideRef.current) {
      if (pyLoadingRef.current) { addLog("⏳ Python se stále načítá...","info"); return; }
      pyLoadingRef.current=true;
      addLog("⏳ Načítám Python runtime (chvíli trvá)...","info");
      try {
        await new Promise((res,rej)=>{ const s=document.createElement("script"); s.src="https://cdn.jsdelivr.net/pyodide/v0.24.1/full/pyodide.js"; s.onload=res; s.onerror=rej; document.head.appendChild(s); });
        pyodideRef.current=await window.loadPyodide({indexURL:"https://cdn.jsdelivr.net/pyodide/v0.24.1/full/"});
        addLog("✓ Python připraven!","info");
      } catch(e) { addLog("✗ Nelze načíst Python: "+e.message,"error"); pyLoadingRef.current=false; return; }
    }
    try {
      pyodideRef.current.globals.set("_out",[]);
      pyodideRef.current.runPython(`import sys\nclass _C:\n def write(self,s):\n  if s.strip(): _out.append(s.rstrip())\n def flush(self): pass\nsys.stdout=sys.stderr=_C()`);
      pyodideRef.current.runPython(activeFile.content);
      const out=pyodideRef.current.globals.get("_out").toJs();
      out.forEach(l=>addLog(l,"log"));
      if (out.length===0) addLog("✓ Kód proběhl bez výstupu","info");
    } catch(e) {
      addLog(`${e.type||"Error"}: ${e.message}`,"error");
      const m=e.message?.match(/line (\d+)/);
      if (m) setErrorLines(prev=>({...prev,[activeFile.id]:parseInt(m[1])}));
    }
  };

  const createFile = () => {
    if (!modalVal.trim()) return;
    const id=uid(); const ext=modalVal.split(".").pop(); const lang=LANG_MAP[ext]||"javascript";
    upd(ps=>ps.map(p=>p.id!==activeProjectId?p:{...p,files:[...p.files,{id,name:modalVal.trim(),content:DEFAULT_FILES[lang]||`// ${modalVal}\n`}],activeFileId:id}));
    setModalVal(""); setModal(null);
  };

  const deleteFile = (fileId) => {
    upd(ps=>ps.map(p=>{ if(p.id!==activeProjectId)return p; const files=p.files.filter(f=>f.id!==fileId); return {...p,files,activeFileId:files[0]?.id||null}; }));
  };

  const createProject = () => {
    if (!modalVal.trim()) return;
    const id=uid(); const fid=uid();
    const proj={id,name:modalVal.trim(),created:Date.now(),files:[{id:fid,name:"main.js",content:DEFAULT_FILES.javascript}],activeFileId:fid};
    upd(ps=>[...ps,proj]);
    setActiveProjectId(id); setSidebarOpen(false); setModalVal(""); setModal(null);
  };

  const deleteProject = (projId) => {
    upd(ps=>{ const next=ps.filter(p=>p.id!==projId); if(activeProjectId===projId) setActiveProjectId(next[0]?.id||null); return next; });
  };

  const commitRename = () => {
    if (!renaming||!renameVal.trim()) { setRenaming(null); return; }
    if (renaming.type==="project") upd(ps=>ps.map(p=>p.id===renaming.id?{...p,name:renameVal.trim()}:p));
    else upd(ps=>ps.map(p=>p.id!==activeProjectId?p:{...p,files:p.files.map(f=>f.id===renaming.id?{...f,name:renameVal.trim()}:f)}));
    setRenaming(null);
  };

  const handleImport = (e) => {
    const file=e.target.files[0]; if(!file)return; setImportErr("");
    const reader=new FileReader();
    reader.onload=(ev)=>{
      try {
        const bytes=new Uint8Array(ev.target.result); const files=[]; let i=0;
        while(i<bytes.length-4){
          if(bytes[i]===0x50&&bytes[i+1]===0x4b&&bytes[i+2]===0x03&&bytes[i+3]===0x04){
            const nl=bytes[i+26]|(bytes[i+27]<<8),el=bytes[i+28]|(bytes[i+29]<<8),cs=bytes[i+18]|(bytes[i+19]<<8)|(bytes[i+20]<<16)|(bytes[i+21]<<24);
            const name=new TextDecoder().decode(bytes.slice(i+30,i+30+nl));
            const ds=i+30+nl+el; const data=bytes.slice(ds,ds+cs);
            if(!name.endsWith("/")) files.push({name:name.split("/").pop(),content:new TextDecoder().decode(data)});
            i=ds+cs;
          } else i++;
        }
        if(files.length===0){setImportErr("ZIP neobsahuje žádné soubory");return;}
        const id=uid(); const pf=files.map(f=>({id:uid(),name:f.name,content:f.content}));
        upd(ps=>[...ps,{id,name:file.name.replace(/\.zip$/,""),created:Date.now(),files:pf,activeFileId:pf[0].id}]);
        setActiveProjectId(id); setSidebarOpen(false);
      } catch(err){setImportErr("Chyba: "+err.message);}
    };
    reader.readAsArrayBuffer(file); e.target.value="";
  };

  const previewContent = useMemo(()=>{
    if(!activeFile)return "";
    if(activeLang==="html")return activeFile.content;
    if(activeLang==="css")return `<html><head><style>${activeFile.content}</style></head><body><div class="container"><div class="title">CSS Preview</div></div></body></html>`;
    return "";
  },[activeFile,activeLang]);

  const C={bg:"#1e1e1e",sidebar:"#252526",border:"#3e3e42",accent:"#007acc",text:"#cccccc",muted:"#6e6e6e",dim:"#9d9d9d",outBg:"#0c0c0c",err:"#f44747",warn:"#cca700",ok:"#4ec9b0"};

  return (
    <div style={{width:"100%",height:"100dvh",display:"flex",flexDirection:"column",background:C.bg,color:C.text,fontFamily:"'Cascadia Code','Fira Code','Consolas',monospace",overflow:"hidden"}}>

      {/* TITLE BAR */}
      <div style={{height:44,background:C.accent,display:"flex",alignItems:"center",padding:"0 10px",gap:8,flexShrink:0,WebkitUserSelect:"none"}}>
        <button onClick={()=>setSidebarOpen(s=>!s)} style={iconBtn}>☰</button>
        <span style={{flex:1,fontSize:13,fontWeight:700,color:"#fff",overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>
          {activeProject?.name||"CodePad"}{activeFile?` / ${activeFile.name}`:""}
        </span>
        {isHtmlCss && <button onClick={runCode} style={iconBtn}>👁</button>}
        {!isHtmlCss && activeFile && <button onClick={runCode} disabled={isRunning} style={iconBtn}>{isRunning?"⏳":"▶"}</button>}
        <button onClick={()=>fileInputRef.current?.click()} style={iconBtn} title="Import ZIP">↑</button>
        {activeProject && <button onClick={()=>exportZip(activeProject)} style={iconBtn} title="Export ZIP">↓</button>}
        <input ref={fileInputRef} type="file" accept=".zip" style={{display:"none"}} onChange={handleImport}/>
      </div>

      {importErr && <div style={{background:"#5a1d1d",color:C.err,padding:"4px 12px",fontSize:12,flexShrink:0}}>{importErr}</div>}

      {/* BODY */}
      <div style={{flex:1,display:"flex",overflow:"hidden",position:"relative"}}>

        {/* SIDEBAR OVERLAY */}
        {sidebarOpen && (
          <div style={{position:"absolute",inset:0,zIndex:50,display:"flex"}}>
            <div style={{width:260,background:C.sidebar,borderRight:`1px solid ${C.border}`,display:"flex",flexDirection:"column",overflow:"hidden",height:"100%"}}>
              <div style={{padding:"12px 12px 6px",display:"flex",justifyContent:"space-between",alignItems:"center",borderBottom:`1px solid ${C.border}`}}>
                <span style={{fontSize:11,color:C.muted,textTransform:"uppercase",letterSpacing:1.5}}>Projekty</span>
                <div style={{display:"flex",gap:8}}>
                  <span onClick={()=>{setModal("newProject");setModalVal("");}} style={{cursor:"pointer",color:C.accent,fontSize:18}}>＋</span>
                  <span onClick={()=>setSidebarOpen(false)} style={{cursor:"pointer",color:C.muted,fontSize:18}}>✕</span>
                </div>
              </div>
              <div style={{flex:1,overflowY:"auto"}}>
                {projects.map(proj=>{
                  const isAct=proj.id===activeProjectId;
                  return (
                    <div key={proj.id}>
                      <div style={{display:"flex",alignItems:"center",padding:"8px 10px",cursor:"pointer",background:isAct?"rgba(0,122,204,.15)":"transparent",borderLeft:isAct?`3px solid ${C.accent}`:"3px solid transparent",gap:6}}
                        onClick={()=>{setActiveProjectId(proj.id);if(!isAct){setSidebarOpen(false);}}}>
                        <span style={{color:isAct?C.accent:C.muted,fontSize:11}}>{isAct?"▾":"▸"}</span>
                        {renaming?.type==="project"&&renaming.id===proj.id?(
                          <input autoFocus value={renameVal} onChange={e=>setRenameVal(e.target.value)}
                            onBlur={commitRename} onKeyDown={e=>{if(e.key==="Enter")commitRename();if(e.key==="Escape")setRenaming(null);}}
                            style={{flex:1,background:"#3c3c3c",border:`1px solid ${C.accent}`,color:C.text,fontSize:13,padding:"2px 6px",outline:"none",borderRadius:3}}/>
                        ):(
                          <span style={{flex:1,fontSize:13,color:isAct?C.text:C.dim,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}
                            onDoubleClick={()=>{setRenaming({type:"project",id:proj.id});setRenameVal(proj.name);}}>{proj.name}</span>
                        )}
                        <span onClick={e=>{e.stopPropagation();deleteProject(proj.id);}} style={{color:C.muted,fontSize:16,cursor:"pointer",padding:"0 2px"}} title="Smazat">×</span>
                      </div>
                      {isAct&&(
                        <div>
                          {proj.files.map(f=>{
                            const lc=LANG_MAP[f.name.split(".").pop()]||"plain";
                            const isAF=f.id===proj.activeFileId;
                            return (
                              <div key={f.id} style={{display:"flex",alignItems:"center",padding:"7px 10px 7px 28px",cursor:"pointer",background:isAF?"rgba(255,255,255,.07)":"transparent",gap:6}}
                                onClick={()=>setActiveFile(f.id)}>
                                <span style={{fontSize:9,fontWeight:700,color:LANG_COLOR[lc]||C.muted,minWidth:18}}>{LANG_ICON[lc]||"•"}</span>
                                {renaming?.type==="file"&&renaming.id===f.id?(
                                  <input autoFocus value={renameVal} onChange={e=>setRenameVal(e.target.value)}
                                    onBlur={commitRename} onKeyDown={e=>{if(e.key==="Enter")commitRename();if(e.key==="Escape")setRenaming(null);}}
                                    style={{flex:1,background:"#3c3c3c",border:`1px solid ${C.accent}`,color:C.text,fontSize:12,padding:"2px 4px",outline:"none",borderRadius:3}}/>
                                ):(
                                  <span style={{flex:1,fontSize:13,color:isAF?"#fff":C.dim,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}
                                    onDoubleClick={()=>{setRenaming({type:"file",id:f.id});setRenameVal(f.name);}}>{f.name}</span>
                                )}
                                {errorLines[f.id]&&<span style={{color:C.err,fontSize:10}}>⚠</span>}
                                <span onClick={e=>{e.stopPropagation();deleteFile(f.id);}} style={{color:C.muted,fontSize:16,cursor:"pointer",padding:"0 2px"}}>×</span>
                              </div>
                            );
                          })}
                          <div onClick={()=>{setModal("newFile");setModalVal("");}} style={{padding:"7px 10px 7px 28px",fontSize:12,color:C.accent,cursor:"pointer"}}>＋ Nový soubor</div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
            <div style={{flex:1,background:"rgba(0,0,0,.4)"}} onClick={()=>setSidebarOpen(false)}/>
          </div>
        )}

        {/* MAIN EDITOR */}
        <div style={{flex:1,display:"flex",flexDirection:"column",overflow:"hidden",minWidth:0}}>
          {/* File tabs */}
          <div style={{display:"flex",background:"#252526",borderBottom:`1px solid ${C.border}`,flexShrink:0,overflowX:"auto",WebkitOverflowScrolling:"touch"}}>
            {activeProject?.files.map(f=>{
              const isAct=f.id===activeProject.activeFileId;
              const lc=LANG_MAP[f.name.split(".").pop()]||"plain";
              return (
                <div key={f.id} onClick={()=>setActiveFile(f.id)}
                  style={{padding:"8px 14px",fontSize:12,cursor:"pointer",whiteSpace:"nowrap",background:isAct?"#1e1e1e":"#2d2d2d",borderRight:`1px solid ${C.border}`,borderTop:isAct?`2px solid ${C.accent}`:"2px solid transparent",display:"flex",alignItems:"center",gap:5,color:isAct?C.text:C.muted,flexShrink:0}}>
                  <span style={{color:LANG_COLOR[lc]||C.muted,fontSize:9,fontWeight:700}}>{LANG_ICON[lc]||"●"}</span>
                  {errorLines[f.id]&&<span style={{color:C.err,fontSize:9}}>●</span>}
                  {f.name}
                </div>
              );
            })}
          </div>

          {/* Code area */}
          <div style={{flex:1,overflow:"hidden",position:"relative",minHeight:0}}>
            {activeFile ? (
              <>
                <div ref={preRef} style={{position:"absolute",top:0,left:0,right:0,bottom:0,overflow:"auto",pointerEvents:"none",zIndex:1,padding:"10px 10px 10px 52px",fontSize:13,lineHeight:"22px"}}>
                  {lines.map((line,i)=>(
                    <CodeLine key={i} line={line} lang={activeLang} isError={errLine===i+1}/>
                  ))}
                  <div style={{height:40}}/>
                </div>
                {/* Line numbers */}
                <div style={{position:"absolute",top:0,left:0,width:46,bottom:0,pointerEvents:"none",zIndex:2,padding:"10px 0",overflow:"hidden"}}>
                  {lines.map((_,i)=>(
                    <div key={i} style={{height:22,lineHeight:"22px",textAlign:"right",paddingRight:8,fontSize:12,color:errLine===i+1?C.err:C.muted}}>{i+1}</div>
                  ))}
                </div>
                <textarea ref={textareaRef} value={activeFile.content}
                  onChange={e=>{setContent(e.target.value);setErrorLines(p=>({...p,[activeFile.id]:null}));}}
                  onKeyDown={handleKeyDown} onScroll={syncScroll}
                  spellCheck={false} autoCapitalize="none" autoCorrect="off" autoComplete="off"
                  style={{position:"absolute",top:0,left:0,right:0,bottom:0,background:"transparent",border:"none",outline:"none",resize:"none",overflow:"auto",color:"transparent",caretColor:"#aeafad",fontFamily:"inherit",fontSize:13,lineHeight:"22px",padding:"10px 10px 10px 52px",zIndex:3,whiteSpace:"pre",WebkitUserSelect:"text"}}
                />
              </>
            ):(
              <div style={{flex:1,display:"flex",alignItems:"center",justifyContent:"center",color:C.muted,flexDirection:"column",gap:14,padding:20,height:"100%"}}>
                <div style={{fontSize:48}}>📂</div>
                <div style={{fontSize:14,textAlign:"center"}}>Otevři sidebar (☰) a vyber projekt</div>
                <button onClick={()=>{setModal("newProject");setModalVal("");}} style={{background:C.accent,border:"none",color:"#fff",padding:"10px 20px",borderRadius:6,cursor:"pointer",fontSize:13,fontFamily:"inherit"}}>＋ Nový projekt</button>
              </div>
            )}
          </div>

          {/* OUTPUT PANEL */}
          {outputOpen && output.length>0 && (
            <div style={{height:"38%",borderTop:`1px solid ${C.border}`,display:"flex",flexDirection:"column",flexShrink:0}}>
              <div style={{display:"flex",background:"#252526",borderBottom:`1px solid ${C.border}`,alignItems:"center",padding:"0 8px"}}>
                <span style={{fontSize:11,color:C.muted,textTransform:"uppercase",letterSpacing:1,padding:"5px 0",flex:1}}>Terminal</span>
                {errLine&&<span style={{fontSize:11,color:C.err}}>⚠ řádek {errLine}</span>}
                <span onClick={()=>{setOutput([]);setOutputOpen(false);setErrorLines({});}} style={{padding:"4px 8px",cursor:"pointer",color:C.muted,fontSize:13}}>✕</span>
              </div>
              <div style={{flex:1,background:C.outBg,padding:"8px 12px",overflowY:"auto",fontSize:12,lineHeight:"20px"}}>
                {output.map((o,i)=>(
                  <div key={i} style={{color:o.type==="error"?C.err:o.type==="warn"?C.warn:o.type==="info"?C.ok:C.text,paddingLeft:o.type==="error"?8:0,borderLeft:o.type==="error"?`2px solid ${C.err}`:"none",marginBottom:1}}>
                    {o.type==="error"&&"✗ "}{o.type==="warn"&&"⚠ "}{o.type==="info"&&"› "}{o.text}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* PREVIEW PANEL */}
          {showPreview && (
            <div style={{height:"45%",borderTop:`1px solid ${C.border}`,display:"flex",flexDirection:"column",flexShrink:0}}>
              <div style={{display:"flex",background:"#252526",borderBottom:`1px solid ${C.border}`,alignItems:"center",padding:"0 8px"}}>
                <span style={{fontSize:11,color:C.muted,textTransform:"uppercase",letterSpacing:1,padding:"5px 0",flex:1}}>Preview</span>
                <span onClick={()=>setShowPreview(false)} style={{padding:"4px 8px",cursor:"pointer",color:C.muted,fontSize:13}}>✕</span>
              </div>
              <iframe srcDoc={previewContent} style={{flex:1,border:"none"}} title="preview" sandbox="allow-scripts"/>
            </div>
          )}
        </div>
      </div>

      {/* STATUS BAR */}
      <div style={{height:24,background:C.accent,display:"flex",alignItems:"center",padding:"0 10px",gap:12,flexShrink:0}}>
        <span style={{fontSize:11,color:"rgba(255,255,255,.7)"}}>{activeFile?`${lines.length} řádků`:""}</span>
        {activeFile&&<span style={{fontSize:11,color:"rgba(255,255,255,.7)"}}>{activeLang}</span>}
        {errLine&&<span style={{fontSize:11,color:"#ffb3b3"}}>⚠ chyba: řádek {errLine}</span>}
        <div style={{flex:1}}/>
        <span style={{fontSize:10,color:"rgba(255,255,255,.5)"}}>{isRunning?"Spouštím...":"Ctrl+↵ = Run"}</span>
      </div>

      {/* MODALS */}
      {modal && (
        <div style={{position:"fixed",inset:0,background:"rgba(0,0,0,.65)",display:"flex",alignItems:"center",justifyContent:"center",zIndex:200,padding:20}} onClick={()=>setModal(null)}>
          <div style={{background:"#252526",border:`1px solid ${C.border}`,borderRadius:10,padding:"20px 22px",width:"100%",maxWidth:340,boxShadow:"0 8px 40px rgba(0,0,0,.7)"}} onClick={e=>e.stopPropagation()}>
            <div style={{fontSize:14,fontWeight:600,color:C.text,marginBottom:14}}>{modal==="newFile"?"Nový soubor":"Nový projekt"}</div>
            <input autoFocus placeholder={modal==="newFile"?"main.js, style.css...":"Název projektu..."} value={modalVal}
              onChange={e=>setModalVal(e.target.value)}
              onKeyDown={e=>{if(e.key==="Enter"){modal==="newFile"?createFile():createProject();}if(e.key==="Escape")setModal(null);}}
              style={{width:"100%",background:"#3c3c3c",border:`1px solid #5c5c5c`,color:C.text,padding:"9px 12px",fontSize:14,borderRadius:6,outline:"none",fontFamily:"inherit",boxSizing:"border-box"}}/>
            <div style={{display:"flex",gap:8,marginTop:12,justifyContent:"flex-end"}}>
              <button onClick={()=>setModal(null)} style={{background:"#3c3c3c",border:"none",color:C.text,padding:"8px 16px",borderRadius:6,cursor:"pointer",fontSize:13,fontFamily:"inherit"}}>Zrušit</button>
              <button onClick={modal==="newFile"?createFile:createProject} style={{background:C.accent,border:"none",color:"#fff",padding:"8px 18px",borderRadius:6,cursor:"pointer",fontSize:13,fontFamily:"inherit",fontWeight:600}}>Vytvořit</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

const iconBtn = {
  background:"rgba(255,255,255,.15)", border:"1px solid rgba(255,255,255,.25)",
  color:"#fff", padding:"5px 10px", borderRadius:5, cursor:"pointer",
  fontSize:14, fontFamily:"inherit", flexShrink:0,
};
