"use client";
import {useEffect,useRef,useState} from "react";
export default function TerritoryLab(){
 const canvas=useRef<HTMLCanvasElement>(null);
 const [paused,setPaused]=useState(false);
 useEffect(()=>{
 const el=canvas.current;if(!el)return;
 const gl=el.getContext("webgl",{antialias:false,alpha:false});if(!gl)return;
 const vertex="attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}";
 const fragment=`precision highp float;
 uniform vec2 resolution,pointer;uniform float time,energy;
 float terrain(vec2 p){return sin(p.x*4.+sin(p.y*3.))*.16+sin(p.y*7.+p.x*2.)*.09+sin(p.x*13.-p.y*8.)*.025;}
 float height(vec2 p){float d=length(p*vec2(.72,1.));return terrain(p)*smoothstep(.35,.95,d)+smoothstep(.35,1.3,d)*.55;}
 void main(){vec2 p=(gl_FragCoord.xy-resolution*.5)/resolution.y*2.;float h=height(p);float e=.004;
 vec3 n=normalize(vec3(height(p-vec2(e,0.))-height(p+vec2(e,0.)),height(p-vec2(0.,e))-height(p+vec2(0.,e)),2.*e));
 vec2 m=(pointer-resolution*.5)/resolution.y*2.;float local=exp(-dot(p-m,p-m)*5.)*energy;
 vec3 light=normalize(vec3(-.5,.8,.65));float diffuse=max(dot(n,light),0.);
 float contour=1.-smoothstep(.025,.11,abs(fract(h*23.)-.5));
 vec3 rock=mix(vec3(.025,.045,.065),vec3(.20,.29,.31),diffuse);
 rock+=contour*vec3(.08,.15,.16)+local*vec3(.13,.28,.30)*pow(diffuse,2.);
 float lake=1.-smoothstep(.34,.39,length(p*vec2(.72,1.))+terrain(p)*.18);
 float wave=sin(p.y*65.+sin(p.x*12.)+time*.65)*.5+.5;
 vec3 water=vec3(.025,.12,.16)+vec3(.04,.13,.15)*wave*.18+local*vec3(.07,.22,.24);
 vec3 color=mix(rock,water,lake);color*=1.-.25*smoothstep(.4,1.6,length(p));gl_FragColor=vec4(color,1.);}
 `;
 function shader(type:number,src:string){const s=gl!.createShader(type)!;gl!.shaderSource(s,src);gl!.compileShader(s);return s;}
 const vs=shader(gl.VERTEX_SHADER,vertex),fs=shader(gl.FRAGMENT_SHADER,fragment),program=gl.createProgram()!;
 gl.attachShader(program,vs);gl.attachShader(program,fs);gl.linkProgram(program);if(!gl.getProgramParameter(program,gl.LINK_STATUS)){gl.deleteProgram(program);gl.deleteShader(vs);gl.deleteShader(fs);return;}
 gl.useProgram(program);const buffer=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);const a=gl.getAttribLocation(program,"p");gl.enableVertexAttribArray(a);gl.vertexAttribPointer(a,2,gl.FLOAT,false,0,0);
 const res=gl.getUniformLocation(program,"resolution"),ptr=gl.getUniformLocation(program,"pointer"),tm=gl.getUniformLocation(program,"time"),en=gl.getUniformLocation(program,"energy");
 const reduced=matchMedia("(prefers-reduced-motion: reduce)");let frame=0,last=0,elapsed=0,x=0,y=0,tx=0,ty=0,strength=0,target=0,visible=true;
 function draw(now:number){if(!el||!gl)return;const dt=Math.min(50,now-last);if(now-last>=32||!last){last=now;const rect=el.getBoundingClientRect();const scale=Math.min(1,Math.sqrt(650000/Math.max(1,rect.width*rect.height)));const w=Math.max(1,Math.round(rect.width*scale)),h=Math.max(1,Math.round(rect.height*scale));if(el.width!==w||el.height!==h){el.width=w;el.height=h;}gl.viewport(0,0,w,h);if(!paused&&!reduced.matches){elapsed+=dt/1000;x+=(tx-x)*.15;y+=(ty-y)*.15;strength+=(target-strength)*.12;}else strength=0;gl.uniform2f(res,w,h);gl.uniform2f(ptr,x*w,y*h);gl.uniform1f(tm,elapsed);gl.uniform1f(en,strength);gl.drawArrays(gl.TRIANGLES,0,3);}if(visible&&!document.hidden&&!paused&&!reduced.matches)frame=requestAnimationFrame(draw);}
 function restart(){cancelAnimationFrame(frame);last=0;if(visible&&!document.hidden)frame=requestAnimationFrame(draw);}
 function move(e:PointerEvent){if(e.pointerType!=="mouse"||reduced.matches||paused)return;const r=el!.getBoundingClientRect();tx=(e.clientX-r.left)/r.width;ty=1-(e.clientY-r.top)/r.height;target=1;}
 function leave(){target=0;}
 const observer=new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;restart();});observer.observe(el);const resize=new ResizeObserver(restart);resize.observe(el);el.addEventListener("pointermove",move);el.addEventListener("pointerleave",leave);document.addEventListener("visibilitychange",restart);reduced.addEventListener("change",restart);restart();
 return()=>{cancelAnimationFrame(frame);observer.disconnect();resize.disconnect();el.removeEventListener("pointermove",move);el.removeEventListener("pointerleave",leave);document.removeEventListener("visibilitychange",restart);reduced.removeEventListener("change",restart);gl.deleteBuffer(buffer);gl.deleteProgram(program);gl.deleteShader(vs);gl.deleteShader(fs);};
 },[paused]);
 return <main className="mx-auto max-w-[1440px] px-4 py-12"><p className="text-xs uppercase tracking-widest text-muted-foreground">Nómada Fantasma / Creative Lab 01</p><h1 className="my-5 text-4xl font-semibold">Territorio · estudio de material</h1><div className="relative overflow-hidden rounded-3xl border border-border bg-[#10262d]"><canvas ref={canvas} aria-hidden="true" className="block h-[65vh] min-h-[320px] w-full"/><button onClick={()=>setPaused(p=>!p)} className="absolute bottom-4 right-4 rounded-full bg-black/80 px-5 py-3 text-white">{paused?"Reanudar":"Pausar"}</button></div><p className="mt-5 text-muted-foreground">Relieve abstracto, no cartografía real. Mueve el cursor para explorar la respuesta localizada de la luz.</p></main>;
}
