const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const config=JSON.parse(fs.readFileSync(path.join(__dirname,'site-config.json'),'utf8'));
const envFile=path.join(__dirname,'.env');
if(!fs.existsSync(envFile)){
 const key=crypto.randomBytes(32).toString('hex');
 let env=fs.readFileSync(path.join(__dirname,'.env.example'),'utf8');env=env.replace(/^ADMIN_TOKEN=.*$/m,'ADMIN_TOKEN='+key).replace(/^NODE_ENV=.*$/m,'NODE_ENV=development');fs.writeFileSync(envFile,env);
 fs.writeFileSync(path.join(__dirname,'本地后台登录.txt'),config.brand+' 本地预览管理页\nhttp://127.0.0.1:'+config.port+'/admin.html\n\n管理员密钥：'+key+'\n\n此密钥仅用于当前预览目录，正式服务器以线上 .env 为准。\n');
}
console.log(config.brand+' local preview: http://127.0.0.1:'+config.port);
