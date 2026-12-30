/* STL 파일을 그대로 줄여서 그리는 작은 뷰어 */
(function(){
const VS=`#version 300 es
in vec3 p; in vec3 n; uniform mat4 M,V,P; out vec3 w; out vec3 nn; out vec3 o;
void main(){ vec4 a=M*vec4(p,1.); w=(V*a).xyz; nn=mat3(V)*mat3(M)*n; o=p; gl_Position=P*V*a; }`;
const FS=`#version 300 es
precision highp float; in vec3 w; in vec3 nn; in vec3 o; out vec4 c;
uniform vec3 col; uniform vec3 amb; uniform float flatn; uniform float gloss; uniform float mode; uniform float alpha;
void main(){
  if(mode>.5){ float r=length(o.xy); float a=smoothstep(1.,.0,r); c=vec4(col*a*a*alpha,a*a*alpha); return; }
  vec3 fn=normalize(cross(dFdx(w),dFdy(w)));
  vec3 n=normalize(mix(normalize(nn),fn,flatn)); if(!gl_FrontFacing&&flatn<.5) n=-n;
  vec3 v=normalize(-w); vec3 L=normalize(vec3(-.45,.85,.6)); vec3 L2=normalize(vec3(.9,.15,.45));
  float d=max(dot(n,L),0.); float d2=max(dot(n,L2),0.); float h=.5+.5*n.y;
  vec3 k=col*(amb*(.42+.38*h)+vec3(1.,.97,.92)*d*.62+vec3(.75,.82,1.)*d2*.16);
  float s=pow(max(dot(n,normalize(L+v)),0.),48.)*gloss; float f=pow(1.-max(dot(n,v),0.),3.)*.18;
  k+=s+f*amb; c=vec4(k*alpha,alpha); }`;
const M4={
 mul(a,b){const r=new Float32Array(16);for(let i=0;i<4;i++)for(let j=0;j<4;j++){let s=0;for(let k=0;k<4;k++)s+=a[k*4+j]*b[i*4+k];r[i*4+j]=s}return r},
 id(){return new Float32Array([1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1])},
 t(x,y,z){const m=M4.id();m[12]=x;m[13]=y;m[14]=z;return m},
 s(x,y,z){const m=M4.id();m[0]=x;m[5]=y===undefined?x:y;m[10]=z===undefined?x:z;return m},
 rx(a){const m=M4.id(),c=Math.cos(a),s=Math.sin(a);m[5]=c;m[6]=s;m[9]=-s;m[10]=c;return m},
 ry(a){const m=M4.id(),c=Math.cos(a),s=Math.sin(a);m[0]=c;m[2]=-s;m[8]=s;m[10]=c;return m},
 rz(a){const m=M4.id(),c=Math.cos(a),s=Math.sin(a);m[0]=c;m[1]=s;m[4]=-s;m[5]=c;return m},
 persp(f,a,n,r){const t=1/Math.tan(f/2),m=new Float32Array(16);m[0]=t/a;m[5]=t;m[10]=(r+n)/(n-r);m[11]=-1;m[14]=2*r*n/(n-r);return m},
 chain(...a){return a.reduce(M4.mul)}
};
function decode(d){
  const s=atob(d.b),u=new Uint8Array(s.length);for(let i=0;i<s.length;i++)u[i]=s.charCodeAt(i);
  const q=new Uint16Array(u.buffer,0,d.nv*3),t=new Uint16Array(u.buffer,d.nv*6,d.nt*3),p=new Float32Array(d.nv*3),n=new Float32Array(d.nv*3);
  for(let i=0;i<p.length;i++)p[i]=q[i]/65535*d.s+d.lo[i%3];
  for(let i=0;i<t.length;i+=3){const a=t[i]*3,b=t[i+1]*3,c=t[i+2]*3;
    const x=p[b]-p[a],y=p[b+1]-p[a+1],z=p[b+2]-p[a+2],X=p[c]-p[a],Y=p[c+1]-p[a+1],Z=p[c+2]-p[a+2];
    const nx=y*Z-z*Y,ny=z*X-x*Z,nz=x*Y-y*X;for(const k of [a,b,c]){n[k]+=nx;n[k+1]+=ny;n[k+2]+=nz}}
  for(let i=0;i<n.length;i+=3){const l=Math.hypot(n[i],n[i+1],n[i+2])||1;n[i]/=l;n[i+1]/=l;n[i+2]/=l}
  return {p,n,t};
}
function Viewer(canvas,opt){
  const gl=canvas.getContext('webgl2',{alpha:true,antialias:true,premultipliedAlpha:true,preserveDrawingBuffer:!!opt.keep});
  if(!gl) return null;
  const sh=(t,s)=>{const x=gl.createShader(t);gl.shaderSource(x,s);gl.compileShader(x);if(!gl.getShaderParameter(x,gl.COMPILE_STATUS))console.error(gl.getShaderInfoLog(x));return x};
  const pr=gl.createProgram();gl.attachShader(pr,sh(gl.VERTEX_SHADER,VS));gl.attachShader(pr,sh(gl.FRAGMENT_SHADER,FS));gl.bindAttribLocation(pr,0,'p');gl.bindAttribLocation(pr,1,'n');gl.linkProgram(pr);gl.useProgram(pr);
  const U={};for(const k of ['M','V','P','col','amb','flatn','gloss','mode','alpha'])U[k]=gl.getUniformLocation(pr,k);
  gl.enable(gl.DEPTH_TEST);gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
  const self={items:[],amb:opt.amb||[1,1,1],view:M4.t(0,0,-(opt.dist||90)),fov:opt.fov||.42,
    mesh(d){const g=d.p?d:decode(d);const vao=gl.createVertexArray();gl.bindVertexArray(vao);
      [g.p,g.n].forEach((a,i)=>{gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ARRAY_BUFFER,a,gl.STATIC_DRAW);gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,3,gl.FLOAT,false,0,0)});
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,g.t,gl.STATIC_DRAW);return {vao,n:g.t.length}},
    size(){const r=Math.min(devicePixelRatio||1,2),w=Math.round(canvas.clientWidth*r),h=Math.round(canvas.clientHeight*r);if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h}return w/h},
    draw(){const a=self.size();if(!canvas.width||!canvas.height)return;gl.viewport(0,0,canvas.width,canvas.height);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
      gl.uniformMatrix4fv(U.P,false,M4.persp(self.fov,a,1,900));gl.uniformMatrix4fv(U.V,false,self.view);gl.uniform3fv(U.amb,self.amb);
      for(const it of self.items){if(!it.mesh||it.hide)continue;gl.depthMask(it.mode!==1);gl.uniformMatrix4fv(U.M,false,it.m);gl.uniform3fv(U.col,it.col);gl.uniform1f(U.flatn,it.flat?1:0);gl.uniform1f(U.gloss,it.gloss||0);gl.uniform1f(U.mode,it.mode||0);gl.uniform1f(U.alpha,it.alpha===undefined?1:it.alpha);
        gl.bindVertexArray(it.mesh.vao);gl.drawElements(gl.TRIANGLES,it.mesh.n,gl.UNSIGNED_SHORT,0)}gl.depthMask(true)}};
  self.quad=()=>self.mesh({p:new Float32Array([-1,-1,0,1,-1,0,1,1,0,-1,1,0]),n:new Float32Array(12),t:new Uint16Array([0,1,2,0,2,3])});
  return self;
}
window.STL={Viewer,M4,decode,hex(h){const n=parseInt(h.slice(1),16);return [n>>16&255,n>>8&255,n&255].map(v=>Math.pow(v/255,1))}};
})();
