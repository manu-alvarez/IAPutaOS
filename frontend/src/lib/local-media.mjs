export const supportedImage = type => ['image/jpeg','image/png','image/webp'].includes(type);
export function fitImage(width,height,max=1024){
 if(!Number.isFinite(width)||!Number.isFinite(height)||width<1||height<1)throw Error('Imagen inválida.');
 const scale=Math.min(1,max/Math.max(width,height));return [Math.max(1,Math.round(width*scale)),Math.max(1,Math.round(height*scale))];
}
export function localVoice(voices){return voices.find(v=>v.localService&&/^es[-_]/i.test(v.lang))||voices.find(v=>v.localService)||null;}
export async function imageFromFile(file){
 if(!file||!supportedImage(file.type)||file.size>20_000_000)throw Error('Selecciona JPG, PNG o WebP de hasta 20 MB.');
 const url=URL.createObjectURL(file);
 try{return await new Promise((resolve,reject)=>{const image=new Image();image.onload=()=>{try{const [w,h]=fitImage(image.naturalWidth,image.naturalHeight);const c=document.createElement('canvas');c.width=w;c.height=h;c.getContext('2d').drawImage(image,0,0,w,h);resolve(c.toDataURL('image/jpeg',.84));}catch(e){reject(e)}};image.onerror=()=>reject(Error('No se pudo leer la imagen.'));image.src=url;});}
 finally{URL.revokeObjectURL(url)}
}
export function safeOwnerBase(value){
 if(typeof value!=='string'||!/^\/(?:[A-Za-z0-9_-]+\/)*[A-Za-z0-9_-]+\/?$/.test(value))throw Error('El backend personal requiere una ruta autenticada del mismo origen.');
 return value.replace(/\/$/,'');
}

// Mode changes must not interrupt listening, capture, inference or playback.
export const modeSwitchAllowed = state => state==='ready'||state==='error';
