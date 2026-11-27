const fs=require('node:fs/promises'),path=require('node:path'),{constants}=require('node:fs');
async function move(from,to){
 const stat=await fs.lstat(from);
 if(stat.isSymbolicLink()) throw new Error('Symlink requires manual review');
 if(stat.isDirectory()) {
  await fs.mkdir(to,{recursive:true,mode:0o700});
  for(const name of await fs.readdir(from)) await move(path.join(from,name),path.join(to,name));
  await fs.rmdir(from); return;
 }
 if(!stat.isFile()) throw new Error('Unexpected file type');
 try{await fs.copyFile(from,to,constants.COPYFILE_EXCL);}
 catch(e){if(e.code!=='EEXIST')throw e;const[a,b]=await Promise.all([fs.readFile(from),fs.readFile(to)]);if(!a.equals(b))throw new Error('Attachment conflict');}
 await fs.chmod(to,0o600); await fs.unlink(from);
}
(async()=>{
 const source=path.resolve('files/support');
 try{await fs.access(source);}catch(e){if(e.code==='ENOENT')return;throw e;}
 await move(source,path.resolve('private/files/support'));
 console.log('Support attachments moved to private storage');
})().catch(()=>{console.error('Migration stopped; review attachment storage before retry');process.exitCode=1;});
