/* Append only the mascot hook to the deployed standalone widget. The original chat service and panel logic stay untouched. */
const fs=require('node:fs'),path=require('node:path'),{transformSync}=require('esbuild');
const read=file=>fs.readFileSync(path.resolve(__dirname,file),'utf8');
function bundle(original){
 const marker="    if (cfg.openOnLoad) setOpen(true);";
 if(original.split(marker).length!==2||original.includes('/*mio-standing*/'))throw Error('Unknown or already patched widget');
 const rig=read('rig.js').split('if(typeof module')[0]+'G.MioRig=rig;})(scope);';
 const player=read('display.js').replace('})(globalThis)','})(scope)');
 const block='(function(){const scope={};'+rig+'\n'+player+'\nconst {MioRig,startMio}=scope;\n'+
 'const MESH_LAYOUT='+read('mesh-layout.json')+',STYLE_TEXT='+JSON.stringify(read('widget.css'))+',TEXTURE_DATA='+
 JSON.stringify(fs.readFileSync(path.join(__dirname,'mini.webp')).toString('base64'))+';\n'+
 read('presence.js')+'\n'+read('widget.js')+'\ninstallMio(host,root,fab,panel)})();';
 const code=transformSync(block,{minify:true,target:'es2020',legalComments:'none'}).code;
 return original.replace(marker,()=>marker+'\n    /*mio-standing*/try{'+code+'}catch(_mioError){}\n')
}
module.exports=bundle;
if(require.main===module){
 const [src,dest]=process.argv.slice(2);
 if(!src||!dest||path.resolve(src)===path.resolve(dest))throw Error('Supply input and distinct output files');
 fs.writeFileSync(dest,bundle(fs.readFileSync(src,'utf8')))
}
