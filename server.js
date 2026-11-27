
const express = require("express");
const session = require("express-session");
const helmet = require("helmet");
const rateLimit = require("express-rate-limit");
const multer = require("multer");
const bcrypt = require("bcryptjs");
const Database = require("better-sqlite3");
const path = require("path");
const fs = require("fs");

const app = express();
const PORT = process.env.PORT || 3000;
const required = ["SESSION_SECRET","ENTRY_PASSWORD","ADMIN_PASSWORD","MOHANA_PASSWORD"];
for (const key of required) if (!process.env[key]) {
  console.error(`Missing ${key}. Copy .env.example to .env and configure it.`);
  process.exit(1);
}
const dbDir = path.join(__dirname, "data");
const uploadDir = path.join(dbDir, "uploads");
fs.mkdirSync(uploadDir, {recursive:true});
const db = new Database(path.join(dbDir, "site.sqlite"));
db.exec(`
CREATE TABLE IF NOT EXISTS survey(id INTEGER PRIMARY KEY, username TEXT, answers TEXT, created_at TEXT DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE IF NOT EXISTS quizzes(id INTEGER PRIMARY KEY, username TEXT, answers TEXT, score INTEGER, total INTEGER, percent INTEGER, created_at TEXT DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE IF NOT EXISTS messages(id INTEGER PRIMARY KEY, sender TEXT, body TEXT, created_at TEXT DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE IF NOT EXISTS media(id INTEGER PRIMARY KEY, uploader TEXT, filename TEXT, original_name TEXT, mimetype TEXT, created_at TEXT DEFAULT CURRENT_TIMESTAMP);
`);
app.use(helmet({contentSecurityPolicy:false}));
app.use(express.json({limit:"1mb"}));
app.use(session({
  secret:process.env.SESSION_SECRET, resave:false, saveUninitialized:false,
  cookie:{httpOnly:true, sameSite:"lax", secure:process.env.NODE_ENV==="production", maxAge:8*60*60*1000}
}));
app.use(express.static(path.join(__dirname,"public")));
const loginLimiter = rateLimit({windowMs:15*60*1000, limit:10, standardHeaders:true, legacyHeaders:false});
const upload = multer({
  storage:multer.diskStorage({
    destination:(req,file,cb)=>cb(null,uploadDir),
    filename:(req,file,cb)=>cb(null,Date.now()+"-"+Math.random().toString(36).slice(2)+path.extname(file.originalname).toLowerCase())
  }),
  limits:{fileSize:50*1024*1024, files:1},
  fileFilter:(req,file,cb)=>{
    const ok=/^(image\/(jpeg|png|gif|webp)|video\/(mp4|webm|quicktime))$/.test(file.mimetype);
    cb(ok?null:new Error("Only JPG, PNG, GIF, WEBP, MP4, WEBM or MOV files are allowed."),ok);
  }
});
const auth=(req,res,next)=>req.session.user?next():res.status(401).json({error:"Please log in."});
const admin=(req,res,next)=>req.session.user?.role==="ADMIN"?next():res.status(403).json({error:"Admin only."});

app.post("/api/entry",loginLimiter,(req,res)=>{
  if(req.body.password!==process.env.ENTRY_PASSWORD) return res.status(401).json({error:"Incorrect entry password."});
  req.session.entry=true; res.json({ok:true});
});
app.get("/api/status",(req,res)=>res.json({entry:!!req.session.entry,user:req.session.user||null}));
app.post("/api/login",loginLimiter,async(req,res)=>{
  if(!req.session.entry) return res.status(403).json({error:"Unlock the website first."});
  const username=String(req.body.username||"");
  const password=String(req.body.password||"");
  const users={ADMIN:process.env.ADMIN_PASSWORD,MohanaRubha:process.env.MOHANA_PASSWORD};
  if(!users[username] || password!==users[username]) return res.status(401).json({error:"Username or password is incorrect."});
  req.session.user={username,role:username}; res.json({ok:true,user:req.session.user});
});
app.post("/api/logout",(req,res)=>{req.session.destroy(()=>res.json({ok:true}));});
app.post("/api/survey",(req,res)=>{
  if(!req.session.entry) return res.status(403).json({error:"Unlock the website first."});
  db.prepare("INSERT INTO survey(username,answers) VALUES(?,?)").run("MohanaRubha",JSON.stringify(req.body.answers||{}));
  res.json({ok:true});
});
app.post("/api/quiz",(req,res)=>{
  if(!req.session.entry) return res.status(403).json({error:"Unlock the website first."});
  const key=[2,1,2,3,0,0,3,2,0,3,0,2,2,2,0,3,1,1,2,0,2,3,2,0,null,1,2,3,null];
  const answers=Array.isArray(req.body.answers)?req.body.answers:[];
  let score=0;
  key.forEach((correct,i)=>{
    if(i===24) { if(Array.isArray(answers[i]) && answers[i].includes(2) && answers[i].includes(3)) score++; }
    else if(i===28) { if(answers[i]!==undefined) score++; }
    else if(answers[i]===correct) score++;
  });
  const percent=Math.round(score/29*100);
  db.prepare("INSERT INTO quizzes(username,answers,score,total,percent) VALUES(?,?,?,?,?)")
    .run(req.session.user.username,JSON.stringify(answers),score,29,percent);
  res.json({score,total:29,percent});
});
app.get("/api/admin/data",auth,admin,(req,res)=>{
  res.json({
    surveys:db.prepare("SELECT * FROM survey ORDER BY id DESC").all(),
    quizzes:db.prepare("SELECT * FROM quizzes ORDER BY id DESC").all()
  });
});
app.post("/api/media",auth,(req,res)=>{
  upload.single("file")(req,res,err=>{
    if(err) return res.status(400).json({error:err.message});
    if(!req.file) return res.status(400).json({error:"Choose a photo or video."});
    db.prepare("INSERT INTO media(uploader,filename,original_name,mimetype) VALUES(?,?,?,?)")
      .run(req.session.user.username,req.file.filename,req.file.originalname,req.file.mimetype);
    res.json({ok:true});
  });
});
app.get("/api/media",auth,(req,res)=>{
  const rows=db.prepare("SELECT * FROM media ORDER BY id DESC").all();
  res.json(rows.map(x=>({...x,url:"/api/media/"+x.id})));
});
app.get("/api/media/:id",auth,(req,res)=>{
  const row=db.prepare("SELECT * FROM media WHERE id=?").get(req.params.id);
  if(!row) return res.sendStatus(404);
  res.sendFile(path.join(uploadDir,row.filename));
});
app.get("/api/messages",auth,(req,res)=>{
  res.json(db.prepare("SELECT * FROM messages ORDER BY id ASC LIMIT 300").all());
});
app.post("/api/messages",auth,(req,res)=>{
  const body=String(req.body.body||"").trim().slice(0,2000);
  if(!body) return res.status(400).json({error:"Message cannot be empty."});
  db.prepare("INSERT INTO messages(sender,body) VALUES(?,?)").run(req.session.user.username,body);
  res.json({ok:true});
});
app.get("*",(req,res)=>res.sendFile(path.join(__dirname,"public","index.html")));
app.listen(PORT,()=>console.log(`Between the Love running on port ${PORT}`));
