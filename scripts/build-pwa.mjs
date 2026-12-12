// Build estático, sem dependências externas. Rasteriza os dois balões do SVG oficial.
import { readFile, writeFile, readdir, mkdir, cp, rm } from 'node:fs/promises';
import { deflateSync } from 'node:zlib';
import { resolve } from 'node:path';
const root = resolve(import.meta.dirname, '..');
const out = resolve(root, 'dist');
const svg = await readFile(resolve(root,'assets/afinzer-icon.svg'),'utf8');
const paths = [...svg.matchAll(/<path fill="(#[\da-fA-F]{6})" d="([^"]+)"/g)].slice(0,2);
if(paths.length !== 2) throw Error('O SVG oficial precisa dos dois balões.');
function polygon(d) {
  const a = d.match(/[a-zA-Z]|-?\d+(?:\.\d+)?/g);
  let x=0,y=0,i=0,cmd='',points=[];
  const num=()=>Number(a[i++]);
  const add=(u,v)=>{x=u;y=v;points.push([u,v]);};
  while(i<a.length){
    if(/^[a-zA-Z]$/.test(a[i])) cmd=a[i++];
    if(cmd==='M'){add(num(),num());cmd='L';}
    else if(cmd==='L'){add(num(),num());}
    else if(cmd==='H'){add(num(),y);}
    else if(cmd==='V'){add(x,num());}
    else if(cmd==='h'){add(x+num(),y);}
    else if(cmd==='v'){add(x,y+num());}
    else if(cmd==='l'){const u=num(),v=num();add(x+u,y+v);}
    else if(cmd==='c'){
      const x0=x,y0=y,x1=x+num(),y1=y+num(),x2=x+num(),y2=y+num(),x3=x+num(),y3=y+num();
      for(let j=1;j<=24;j++){const t=j/24,k=1-t;add(k*k*k*x0+3*k*k*t*x1+3*k*t*t*x2+t*t*t*x3,k*k*k*y0+3*k*k*t*y1+3*k*t*t*y2+t*t*t*y3);}
    }else if(cmd==='Z'||cmd==='z'){break;}
    else throw Error('Comando de desenho não previsto: '+cmd);
  }
  if(points.length<3||points.some(p=>p.some(v=>!Number.isFinite(v))))throw Error('Contorno inválido');
  return points;
}
const shapes=paths.map(p=>({rgb:[1,3,5].map(i=>parseInt(p[1].slice(i,i+2),16)),points:polygon(p[2])}));
function crc32(bytes){let c=0xffffffff;for(const b of bytes){c^=b;for(let k=0;k<8;k++)c=(c>>>1)^((c&1)?0xedb88320:0);}return (c^0xffffffff)>>>0;}
function chunk(type,data){const label=Buffer.from(type),body=Buffer.concat([label,data]),size=Buffer.alloc(4),crc=Buffer.alloc(4);size.writeUInt32BE(data.length);crc.writeUInt32BE(crc32(body));return Buffer.concat([size,body,crc]);}
function png(n){
 const scale=2,s=n*scale,pixels=Buffer.alloc(s*s*3);
 for(let i=0;i<pixels.length;i+=3){pixels[i]=255;pixels[i+1]=249;pixels[i+2]=236;}
 for(const {rgb,points} of shapes){
   const pp=points.map(([x,y])=>[(512+(x-512)*.85)*s/1024,(512+(y-530)*.85)*s/1024]);
   for(let row=0;row<s;row++){
     const py=row+.5,xs=[];
     for(let j=0;j<pp.length;j++){const [x1,y1]=pp[j],[x2,y2]=pp[(j+1)%pp.length];if((y1<=py&&py<y2)||(y2<=py&&py<y1))xs.push(x1+(py-y1)*(x2-x1)/(y2-y1));}
     xs.sort((a,b)=>a-b);
     for(let k=0;k+1<xs.length;k+=2)for(let x=Math.max(0,Math.ceil(xs[k]-.5));x<Math.min(s,Math.ceil(xs[k+1]-.5));x++){const off=(row*s+x)*3;pixels[off]=rgb[0];pixels[off+1]=rgb[1];pixels[off+2]=rgb[2];}
   }
 }
 const data=Buffer.alloc(n*(1+n*3));
 for(let y=0;y<n;y++)for(let x=0;x<n;x++)for(let c=0;c<3;c++){
   const i=((2*y)*s+2*x)*3+c;
   data[y*(1+3*n)+1+3*x+c]=Math.round((pixels[i]+pixels[i+3]+pixels[i+s*3]+pixels[i+s*3+3])/4);
 }
 const ihdr=Buffer.alloc(13);ihdr.writeUInt32BE(n,0);ihdr.writeUInt32BE(n,4);ihdr[8]=8;ihdr[9]=2;
 return Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),chunk('IHDR',ihdr),chunk('IDAT',deflateSync(data)),chunk('IEND',Buffer.alloc(0))]);
}
await rm(out,{recursive:true,force:true});await mkdir(out,{recursive:true});
for(const file of await readdir(root,{withFileTypes:true})){
 if(file.isFile() && /\.(html|css|js|mjs|json|webmanifest|txt|xml|webp|png|jpe?g|gif|svg|mp4|ico)$/i.test(file.name) && !/(?:test\.mjs|vercel\.json|package(?:-lock)?\.json)$/i.test(file.name))await cp(resolve(root,file.name),resolve(out,file.name));
}
await cp(resolve(root,'assets'),resolve(out,'assets'),{recursive:true});
for(const n of [180,192,512])await writeFile(resolve(out,'assets','pwa-icon-'+n+'.png'),png(n));
// ICO multirresolução, usando os mesmos dois balões oficiais do PWA.
const iconSizes=[16,24,32,48,64,128,256];
const iconPngs=iconSizes.map(png);
const icoHeader=Buffer.alloc(6+16*iconSizes.length);icoHeader.writeUInt16LE(1,2);icoHeader.writeUInt16LE(iconSizes.length,4);
let icoOffset=icoHeader.length;
for(let i=0;i<iconSizes.length;i++){const pos=6+i*16,n=iconSizes[i],b=iconPngs[i];icoHeader[pos]=icoHeader[pos+1]=n===256?0:n;icoHeader.writeUInt16LE(1,pos+4);icoHeader.writeUInt16LE(24,pos+6);icoHeader.writeUInt32LE(b.length,pos+8);icoHeader.writeUInt32LE(icoOffset,pos+12);icoOffset+=b.length;}
await writeFile(resolve(out,'assets','afinzer-desktop.ico'),Buffer.concat([icoHeader,...iconPngs]));
console.log('Afinzer PWA: arquivos estáticos e três ícones gerados.');

// Package the exact extension source; no dependency or binary from third parties.
const extRoot=resolve(root,'connectors/afinzer-web');
const files=['manifest.json','background.mjs','reader.mjs','bridge.js','popup.html','popup.mjs','LEIA-ME.txt'];
let offset=0;const parts=[],central=[];
for(const name of files){
 const bytes=await readFile(resolve(extRoot,name)),n=Buffer.from(name),crc=crc32(bytes),local=Buffer.alloc(30),entry=Buffer.alloc(46);
 local.writeUInt32LE(0x04034b50,0);local.writeUInt16LE(20,4);local.writeUInt32LE(crc,14);local.writeUInt32LE(bytes.length,18);local.writeUInt32LE(bytes.length,22);local.writeUInt16LE(n.length,26);
 entry.writeUInt32LE(0x02014b50,0);entry.writeUInt16LE(20,4);entry.writeUInt16LE(20,6);entry.writeUInt32LE(crc,16);entry.writeUInt32LE(bytes.length,20);entry.writeUInt32LE(bytes.length,24);entry.writeUInt16LE(n.length,28);entry.writeUInt32LE(offset,42);
 parts.push(local,n,bytes);central.push(entry,n);offset+=local.length+n.length+bytes.length;
}
const directory=Buffer.concat(central),end=Buffer.alloc(22);end.writeUInt32LE(0x06054b50,0);end.writeUInt16LE(files.length,8);end.writeUInt16LE(files.length,10);end.writeUInt32LE(directory.length,12);end.writeUInt32LE(offset,16);
await mkdir(resolve(out,'downloads'),{recursive:true});await writeFile(resolve(out,'downloads/AfinzerMusicWeb-beta.zip'),Buffer.concat([...parts,directory,end]));
