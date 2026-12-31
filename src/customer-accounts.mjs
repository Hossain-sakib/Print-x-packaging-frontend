import { randomBytes, randomUUID } from "node:crypto";
import nodemailer from "nodemailer";

export function customerAccounts({db,body,send,hash,passwordHash,verifies,transaction}){
  db.exec(`
    CREATE TABLE IF NOT EXISTS customers(id TEXT PRIMARY KEY, email TEXT UNIQUE NOT NULL, name TEXT NOT NULL, password TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS customer_sessions(token TEXT PRIMARY KEY, customer TEXT NOT NULL, expires INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS customer_verifications(token TEXT PRIMARY KEY, email TEXT NOT NULL, expires INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS customer_password_resets(token TEXT PRIMARY KEY, customer TEXT NOT NULL, expires INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS customer_addresses(id TEXT PRIMARY KEY, customer TEXT NOT NULL, label TEXT NOT NULL, address TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS customer_wishlist(customer TEXT NOT NULL, product TEXT NOT NULL, PRIMARY KEY(customer,product));
    CREATE TABLE IF NOT EXISTS customer_drafts(customer TEXT NOT NULL, product TEXT NOT NULL, design TEXT NOT NULL, updated INTEGER NOT NULL, PRIMARY KEY(customer,product));
    CREATE INDEX IF NOT EXISTS customer_sessions_customer ON customer_sessions(customer);
    CREATE INDEX IF NOT EXISTS customer_sessions_expires ON customer_sessions(expires);
    CREATE INDEX IF NOT EXISTS customer_addresses_customer ON customer_addresses(customer,label);
  `);
  const {SMTP_HOST,SMTP_PORT,SMTP_USER,SMTP_PASSWORD,SMTP_FROM,PUBLIC_ORIGIN}=process.env;
  let origin;
  if(PUBLIC_ORIGIN){
    try{origin=new URL(PUBLIC_ORIGIN);}catch{console.error("Invalid PUBLIC_ORIGIN; customer registration disabled.");}
  }
  const configured=Boolean(SMTP_HOST&&SMTP_USER&&SMTP_PASSWORD&&SMTP_FROM&&origin?.protocol==="https:");
  const port=Number(SMTP_PORT||465);
  const mail=configured?nodemailer.createTransport({host:SMTP_HOST,port,secure:port===465,requireTLS:port!==465,
    auth:{user:SMTP_USER,pass:SMTP_PASSWORD},connectionTimeout:7000,socketTimeout:10000}):null;
  const ttl=7*86400000;
  const fallbackHash=passwordHash(randomBytes(32).toString("hex"));
  const limits=new Map();
  function allowed(key,max,duration){
    const now=Date.now();
    if(limits.size>=5000)for(const [id,entry] of limits)if(entry.until<=now)limits.delete(id);
    if(limits.size>=5000&&!limits.has(key))return false;
    const entry=limits.get(key);
    if(!entry||entry.until<=now){limits.set(key,{count:1,until:now+duration});return true;}
    return ++entry.count<=max;
  }
  const tokenFor=req=>req.headers.cookie?.match(/(?:^|;\s*)pxcustomer=([a-f0-9]{64})(?:;|$)/)?.[1];
  function session(req){
    const token=tokenFor(req);
    if(!token)return null;
    return db.prepare("SELECT c.id,c.email,c.name FROM customer_sessions s JOIN customers c ON c.id=s.customer WHERE s.token=? AND s.expires>?")
      .get(hash(token),Date.now())||null;
  }
  function setCookie(res,value,maxAge){
    const secure=process.env.NODE_ENV==="production"||process.env.SECURE_COOKIES==="true";
    res.setHeader("Set-Cookie",`pxcustomer=${value}; Path=/; Max-Age=${maxAge}; HttpOnly; SameSite=Lax${secure?"; Secure":""}`);
  }
  function signIn(req,res,customer){
    const token=randomBytes(32).toString("hex"), old=tokenFor(req);
    transaction(()=>{
      db.prepare("DELETE FROM customer_sessions WHERE expires <= ? OR token=?").run(Date.now(),old?hash(old):"");
      db.prepare("INSERT INTO customer_sessions VALUES(?,?,?)").run(hash(token),customer.id,Date.now()+ttl);
    });
    setCookie(res,token,ttl/1000);
    send(res,{name:customer.name,email:customer.email});
  }
  async function handleCustomer(req,res,path){
    const method=req.method;
    if(path==="/api/customer/session"&&method==="GET"){
      const customer=session(req);
      const drafts=customer?db.prepare("SELECT product,updated FROM customer_drafts WHERE customer=? ORDER BY updated DESC").all(customer.id):[];
      return send(res,{customer,registrationEnabled:configured,drafts});
    }
    if(path==="/api/customer/logout"&&method==="POST"){
      const token=tokenFor(req);
      if(token)db.prepare("DELETE FROM customer_sessions WHERE token=?").run(hash(token));
      setCookie(res,"",0);return send(res,{ok:true});
    }
    if(path==="/api/customer/profile"||path==="/api/customer/addresses"||path==="/api/customer/wishlist"){
      const customer=session(req);
      if(!customer)return send(res,{error:"Sign in to continue."},401);
      if(method==="GET"){
        if(path.endsWith("/profile"))return send(res,{name:customer.name,email:customer.email});
        if(path.endsWith("/addresses"))return send(res,db.prepare("SELECT id,label,address FROM customer_addresses WHERE customer=? ORDER BY label").all(customer.id));
        return send(res,db.prepare("SELECT product FROM customer_wishlist WHERE customer=? ORDER BY product").all(customer.id).map(row=>row.product));
      }
      if(method!=="POST")return send(res,{error:"Not found."},404);
      const input=await body(req,2048);
      if(path.endsWith("/profile")){
        const name=typeof input.name==="string"?input.name.trim():"";
        if(!name||name.length>120)return send(res,{error:"Enter your name."},400);
        db.prepare("UPDATE customers SET name=? WHERE id=?").run(name,customer.id);
      }else if(path.endsWith("/addresses")){
        const label=typeof input.label==="string"?input.label.trim():"";
        const address=typeof input.address==="string"?input.address.trim():"";
        if(input.remove===true){
          db.prepare("DELETE FROM customer_addresses WHERE id=? AND customer=?").run(String(input.id||""),customer.id);
        }else if(!label||label.length>80||!address||address.length>500){
          return send(res,{error:"Enter an address and label."},400);
        }else if(input.id){
          db.prepare("UPDATE customer_addresses SET label=?,address=? WHERE id=? AND customer=?").run(label,address,String(input.id),customer.id);
        }else{
          const added=transaction(()=>{
            if(db.prepare("SELECT COUNT(*) AS total FROM customer_addresses WHERE customer=?").get(customer.id).total>=20)return false;
            db.prepare("INSERT INTO customer_addresses VALUES(?,?,?,?)").run(randomUUID(),customer.id,label,address);
            return true;
          });
          if(!added)return send(res,{error:"You can save up to 20 addresses."},400);
        }
      }else{
        if(typeof input.product!=="string"||!/^[a-z0-9-]{1,100}$/.test(input.product))return send(res,{error:"Choose a product."},400);
        if(input.remove===true)db.prepare("DELETE FROM customer_wishlist WHERE customer=? AND product=?").run(customer.id,input.product);
        else transaction(()=>{
          if(db.prepare("SELECT COUNT(*) AS total FROM customer_wishlist WHERE customer=?").get(customer.id).total>=100)throw Error("Your wishlist is full.");
          db.prepare("INSERT OR IGNORE INTO customer_wishlist VALUES(?,?)").run(customer.id,input.product);
        });
      }
      return send(res,{ok:true});
    }
    const product=new URL(req.url,"http://localhost").searchParams.get("product");
    if(path==="/api/customer/draft"){
      const customer=session(req);
      if(!customer)return send(res,{error:"Sign in to save to your account."},401);
      if(!product||!/^[a-z0-9-]{1,100}$/.test(product))return send(res,{error:"Choose a valid product."},400);
      if(method==="GET"){
        const saved=db.prepare("SELECT design,updated FROM customer_drafts WHERE customer=? AND product=?").get(customer.id,product);
        return send(res,{draft:saved?JSON.parse(saved.design):null,updated:saved?.updated||null});
      }
      if(method==="POST"){
        const draft=await body(req,8192);
        const fields=Object.entries(draft||{});
        if(!draft||Array.isArray(draft)||typeof draft!=="object"||!fields.length||fields.length>65||
          fields.some(([key,value])=>!/^[-:\w]{1,80}$/.test(key)||!["number","string","boolean"].includes(typeof value)||String(value).length>1000))
          return send(res,{error:"Invalid draft options."},400);
        const updated=Date.now();
        transaction(()=>{
          db.prepare("INSERT INTO customer_drafts VALUES(?,?,?,?) ON CONFLICT(customer,product) DO UPDATE SET design=excluded.design,updated=excluded.updated")
            .run(customer.id,product,JSON.stringify(draft),updated);
          db.prepare("DELETE FROM customer_drafts WHERE customer=? AND product NOT IN (SELECT product FROM customer_drafts WHERE customer=? ORDER BY updated DESC LIMIT 50)").run(customer.id,customer.id);
        });
        return send(res,{ok:true,updated});
      }
    }
    if(method!=="POST")return send(res,{error:"Not found."},404);
    const input=await body(req,8192), ip=req.socket.remoteAddress||"unknown";
    if(path==="/api/customer/forgot"){
      if(!configured)return send(res,{error:"Password reset email is unavailable."},503);
      const email=typeof input.email==="string"?input.email.trim().toLowerCase():"";
      if(email.length>254||!/^\S+@\S+\.\S+$/.test(email))return send(res,{error:"Enter a valid email address."},400);
      if(!allowed("forgot:"+ip,15,900000)||!allowed("forgot:"+email,3,900000))return send(res,{error:"Too many attempts. Try again later."},429);
      const customer=db.prepare("SELECT id FROM customers WHERE email=?").get(email);
      if(!customer)return send(res,{ok:true},202);
      const token=randomBytes(32).toString("hex");
      transaction(()=>{
        db.prepare("DELETE FROM customer_password_resets WHERE expires<=? OR customer=?").run(Date.now(),customer.id);
        db.prepare("INSERT INTO customer_password_resets VALUES(?,?,?)").run(hash(token),customer.id,Date.now()+30*60000);
      });
      const link=new URL("/reset-password",origin);
      link.searchParams.set("token",token);
      send(res,{ok:true},202);
      try{
        await mail.sendMail({from:SMTP_FROM,to:email,subject:"Reset your Print X Packaging password",
          text:`Use this link within 30 minutes to reset your password.\n\n${link}\n\nIf you didn’t request this, you can ignore this email.`});
      }catch(error){
        db.prepare("DELETE FROM customer_password_resets WHERE token=?").run(hash(token));
        console.error("Customer reset mail failed",error.code||"SMTP");
      }
      return;
    }
    if(path==="/api/customer/reset"){
      if(!allowed("reset:"+ip,20,900000))return send(res,{error:"Too many attempts. Try again later."},429);
      if(typeof input.token!=="string"||!/^[a-f0-9]{64}$/.test(input.token)||typeof input.password!=="string"||
        input.password.length<12||input.password.length>128)return send(res,{error:"Enter a valid reset link and a password of at least 12 characters."},400);
      const digest=hash(input.token);
      const valid=db.prepare("SELECT customer FROM customer_password_resets WHERE token=? AND expires>?").get(digest,Date.now());
      if(!valid)return send(res,{error:"This reset link is invalid or has expired."},400);
      const password=await passwordHash(input.password);
      const changed=transaction(()=>{
        if(!db.prepare("DELETE FROM customer_password_resets WHERE token=? AND expires>?").run(digest,Date.now()).changes)return false;
        db.prepare("UPDATE customers SET password=? WHERE id=?").run(password,valid.customer);
        db.prepare("DELETE FROM customer_sessions WHERE customer=?").run(valid.customer);
        return true;
      });
      if(!changed)return send(res,{error:"This reset link is invalid or has expired."},400);
      setCookie(res,"",0);
      return send(res,{ok:true});
    }
    if(path==="/api/customer/complete"){
      if(!allowed("complete:"+ip,20,900000))return send(res,{error:"Too many attempts. Try again later."},429);
      if(typeof input.token!=="string"||!/^[a-f0-9]{64}$/.test(input.token)||typeof input.password!=="string"||
        input.password.length<12||input.password.length>128||typeof input.name!=="string"||!input.name.trim()||input.name.length>120)
        return send(res,{error:"Enter your name and a password of at least 12 characters."},400);
      const digest=hash(input.token);
      const claim=db.prepare("SELECT email FROM customer_verifications WHERE token=? AND expires>?").get(digest,Date.now());
      if(!claim)return send(res,{error:"This verification link is invalid or has expired."},400);
      const customer={id:randomUUID(),email:claim.email,name:input.name.trim()};
      const password=await passwordHash(input.password);
      const created=transaction(()=>{
        const result=db.prepare("DELETE FROM customer_verifications WHERE token=? AND expires>?").run(digest,Date.now());
        if(!result.changes)return false;
        return Boolean(db.prepare("INSERT OR IGNORE INTO customers VALUES(?,?,?,?)").run(customer.id,customer.email,customer.name,password).changes);
      });
      if(!created)return send(res,{error:"This verification link has already been used or the account exists."},400);
      return signIn(req,res,customer);
    }
    if(!["/api/customer/register","/api/customer/login"].includes(path))return send(res,{error:"Not found."},404);
    const email=typeof input.email==="string"?input.email.trim().toLowerCase():"";
    if(email.length>254||!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))return send(res,{error:"Enter a valid email address."},400);
    const customer=db.prepare("SELECT * FROM customers WHERE email=?").get(email);
    const login=path.endsWith("/login");
    if(!allowed(path+":"+ip,login?40:15,900000)||!allowed(path+":"+email,login?8:3,900000))
      return send(res,{error:"Too many attempts. Try again later."},429);
    if(login){
      const password=input.password;
      if(typeof password!=="string"||password.length>128)return send(res,{error:"Invalid email or password."},401);
      const matched=await verifies(password,customer?.password||await fallbackHash);
      if(!matched||!customer)return send(res,{error:"Invalid email or password."},401);
      return signIn(req,res,customer);
    }
    if(!configured)return send(res,{error:"Online registration is not available yet."},503);
    if(!customer){
      const token=randomBytes(32).toString("hex");
      db.prepare("DELETE FROM customer_verifications WHERE expires <= ?").run(Date.now());
      db.prepare("INSERT INTO customer_verifications VALUES(?,?,?)").run(hash(token),email,Date.now()+30*60000);
      const link=new URL("/verify-email",origin);link.searchParams.set("token",token);
      try{
        await mail.sendMail({from:SMTP_FROM,to:email,subject:"Verify your Print X Packaging account",
          text:`Use this link within 30 minutes to verify your email and choose a password.\n\n${link}\n\nIf you didn’t request this, you can ignore this email.`});
      }catch(error){
        db.prepare("DELETE FROM customer_verifications WHERE token=?").run(hash(token));
        console.error("Customer verification mail failed",error.code||"SMTP");
        return send(res,{error:"We couldn’t send a verification email. Please try again later."},503);
      }
    }
    return send(res,{ok:true},202);
  }
  return {handleCustomer,customerSession:session};
}
