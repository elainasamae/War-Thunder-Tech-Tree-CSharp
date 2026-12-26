/* Local WebGL player of the authored mesh rig, with optional Cubism Core verification input. */
(function(G){
const R=G.MioRig;
G.startMio=async function startMio(canvas,layout,src,core=null){
 const atlas=new Image();atlas.src=src;await atlas.decode();
 const gl=canvas.getContext('webgl',{alpha:true,antialias:true,powerPreference:'low-power',preserveDrawingBuffer:true,premultipliedAlpha:true});
 if(!gl)throw new Error('WebGL unavailable');
 const program=gl.createProgram();
 function shader(type,s){const q=gl.createShader(type);gl.shaderSource(q,s);gl.compileShader(q);if(!gl.getShaderParameter(q,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(q));gl.attachShader(program,q)}
 shader(gl.VERTEX_SHADER,'attribute vec2 a,uv;varying vec2 v;uniform vec4 eye;void main(){v=uv;gl_Position=vec4((a.x-eye.x)*eye.z*eye.w/690.,(eye.y-a.y)*eye.z/690.,0.,1.);}');
 shader(gl.FRAGMENT_SHADER,'precision mediump float;uniform sampler2D pic;uniform float alpha;varying vec2 v;void main(){gl_FragColor=texture2D(pic,v,-0.45)*alpha;}');
 gl.linkProgram(program);if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error('WebGL link failed');gl.useProgram(program);
 const pos=gl.getAttribLocation(program,'a'),uv=gl.getAttribLocation(program,'uv'),opacity=gl.getUniformLocation(program,'alpha'),eye=gl.getUniformLocation(program,'eye');
 gl.enableVertexAttribArray(pos);gl.enableVertexAttribArray(uv);
 gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);gl.clearColor(0,0,0,0);
 const tex=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,tex);gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,true);
 gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,atlas);
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);gl.generateMipmap(gl.TEXTURE_2D);
 function buffer(data,element=false){let b=gl.createBuffer(),t=element?gl.ELEMENT_ARRAY_BUFFER:gl.ARRAY_BUFFER;gl.bindBuffer(t,b);gl.bufferData(t,data,gl.STATIC_DRAW);return b}
 const models=layout.map(R.mesh),data=models.map((m,i)=>{
  let coords=core?Array.from(core.drawables.vertexUvs[i],(v,j)=>j%2?1-v:v):m.uv.flatMap(([u,v])=>[u,v*atlas.width/atlas.height]);
  const triangles=core?core.drawables.indices[i]:new Uint16Array(m.tri.flat());
  return {m,tex:buffer(new Float32Array(coords)),idx:buffer(triangles,true),n:triangles.length,buf:gl.createBuffer(),arr:new Float32Array(m.xy.length*2)};
 });
 function draw(p,z=0){
  gl.viewport(0,0,gl.drawingBufferWidth,gl.drawingBufferHeight);gl.clear(gl.COLOR_BUFFER_BIT);
  const aspect=gl.drawingBufferHeight/gl.drawingBufferWidth;
  gl.uniform4f(eye,627,627-203*z,1+.45*z,aspect);
  if(core){core.parameters.values.set(p);core.update()}
  const view=p[14]>=.5?R.turnFrame(p):0;
  for(let i=0;i<data.length;i++){
   const {m,tex,idx,n,buf,arr}=data[i];let a=1;
   if(!core&&(!!m.side!==(p[14]>=.5)||(m.turn||0)!==view))continue;
   if(core){const v=core.drawables.vertexPositions[i];for(let j=0;j<arr.length;j+=2){arr[j]=627+v[j]*627;arr[j+1]=627-v[j+1]*627}a=core.drawables.opacities[i]}
   else a=R.animate(m,p,arr);
   if(a<=.0001)continue;
   gl.uniform1f(opacity,a);gl.bindBuffer(gl.ARRAY_BUFFER,tex);gl.vertexAttribPointer(uv,2,gl.FLOAT,false,0,0);
   gl.bindBuffer(gl.ARRAY_BUFFER,buf);gl.bufferData(gl.ARRAY_BUFFER,arr,gl.STREAM_DRAW);gl.vertexAttribPointer(pos,2,gl.FLOAT,false,0,0);
   gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,idx);gl.drawElements(gl.TRIANGLES,n,gl.UNSIGNED_SHORT,0)
  }
 }
 draw(R.DEFAULT);return draw;
}
})(globalThis)
