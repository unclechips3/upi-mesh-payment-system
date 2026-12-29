require("dotenv").config();
const express = require("express");
const path = require("node:path");
const site = express();
const api = require("./src/app");
const connect = require("./src/config/db");
site.disable("x-powered-by");
site.use((req,res,next)=>{
    res.set("Content-Security-Policy","default-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'");
    res.set("Cache-Control","no-store");
    res.set("X-Content-Type-Options","nosniff");
    next();
});
site.use(express.static(path.join(__dirname,"dashboard"),{redirect:false}));
site.use(api);
const port = Number(process.env.PORT || 3000);
connect().then(()=>site.listen(port,"127.0.0.1",()=>{
    console.log("Open http://127.0.0.1:"+port);
})).catch(err=>{console.error(err.name);process.exitCode=1;});
