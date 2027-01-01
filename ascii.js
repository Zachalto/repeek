"use strict";
// The moving picture at the top of the home page. One of three is picked at random each time the site opens, never the same one twice in a row, and it doubles as the opening.
// A small picture is drawn first, six dots per character. Then every six dots become the one character whose shape fits them best, so edges stay sharp.
const ascii = (() => {
  const LIB = `#version 300 es
precision highp float; out vec4 o; uniform vec2 px, cell, M; uniform float T, V, H, center, zoom, edge, wide, nameA; uniform sampler2D nameT;
float hash(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
float hash3(vec3 p){ p=fract(p*.3183099+.1); p*=17.; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
float noise(vec3 x){ vec3 i=floor(x), f=fract(x); f=f*f*(3.-2.*f);
  return mix(mix(mix(hash3(i),hash3(i+vec3(1,0,0)),f.x),mix(hash3(i+vec3(0,1,0)),hash3(i+vec3(1,1,0)),f.x),f.y),mix(mix(hash3(i+vec3(0,0,1)),hash3(i+vec3(1,0,1)),f.x),mix(hash3(i+vec3(0,1,1)),hash3(i+vec3(1,1,1)),f.x),f.y),f.z); }
float fbm(vec3 p){ return noise(p)*.55+noise(p*2.1+3.)*.28+noise(p*4.3+7.)*.17; }
float sq(float x){ return x*x; }
float ease(float a,float b,float x){ x=clamp((x-a)/(b-a),0.,1.); return x*x*x*(x*(x*6.-15.)+10.); }
float word(vec2 uv,float blur){ return (uv.x>0.&&uv.x<1.&&uv.y>0.&&uv.y<1.)?textureLod(nameT,uv,blur).a:0.; } // the name, 0 to 1 across and up
vec2 scene(vec2 p); // x: how bright, y: how much accent colour
void main(){ float y=gl_FragCoord.y*cell.y/px.y-.5, rest=ease(1.6,2.6,T); vec2 r=scene(vec2((gl_FragCoord.x*cell.x-.5*px.x)/px.y,y-center)*zoom);
  r.x*=1.-rest*.95*(1.-smoothstep(edge-.05,edge+.1,y)); r.x*=1.-rest*.75*smoothstep(.385,.44,y); o=vec4(clamp(r,0.,1.),0,1); } // quiet behind the words and the menu
`;
  // Every scene is a function of T, the seconds since the site opened. The first 2.6 are the opening
  const SCENES = {
    // The name in solid letters over black ice. While the mouse moves a few characters stray like bullets do, but the faces never move, so it can always be read
    name: `float ink(vec2 p,float blur){ return word(p/vec2(wide,wide/nameA)+.5,blur); }
float snow(vec2 p,float s,float v){ vec2 g=p*s+vec2(T*v*.5+sin(T*.2+p.y*3.)*.3,T*v), c=floor(g); vec2 at=vec2(hash(c),hash(c+7.3))*.7+.15; return step(.7,hash(c+3.1))*step(length((g-c-at)*vec2(1.,.7)),s*.004); }
vec2 scene(vec2 p){ float open=1.-ease(.75,1.35,T), grow=ease(1.2,2.3,T), tall=wide/nameA; vec2 c=floor(gl_FragCoord.xy/vec2(2,3)); float k=floor(mod(T*12.,4096.)), a=6.283*hash(c+k*.37), d=sqrt(hash(c*1.7+k*.61)); vec2 dir=vec2(cos(a),sin(a))*d;
  vec2 q=p+open*dir*vec2(.55,.32), lean=vec2(.05*sin(T*.24+.6)+M.x*.09,-.1-M.y*.03)*tall*grow; float face=smoothstep(.3,.7,ink(q,0.)), e=tall*.035, lum=0., ice=0.;
  for(int i=1;i<=16;i++){ float z=float(i)/16.; if(ink(q-lean*z,0.)>.5){ lum=mix(.3,.1,z); ice=1.; break; } } // the sides, cut from ice
  if(face>0.){ vec2 g=vec2(ink(q+vec2(e,0),2.)-ink(q-vec2(e,0),2.),ink(q+vec2(0,e),2.)-ink(q-vec2(0,e),2.)); float sweep=exp(-sq((p.x+p.y*.6-(fract(T*.09)*6.-3.))*2.6)); // the faces, lit from the top left
    float top=clamp(.74+.3*p.y/tall+.2*dot(-g,vec2(-.45,.89))+.35*sweep,.42,1.)*(1.-.35*open); lum=mix(lum,top,face); ice=mix(ice,.25*(1.-sweep)*smoothstep(.1,-.5,p.y/tall),face); }
  float floorY=-.56*tall, under=floorY-p.y; if(under>0.){ float wave=noise(vec3(p.x*7.,under*60.,T*.35)); vec2 m=vec2(p.x+(wave-.5)*(.006+under*.1),floorY+under*1.5); lum=max(lum,ink(m,1.)*.5*exp(-under/tall*5.)*(.5+.7*wave)*grow); ice=1.; }
  float flake=max(snow(p,9.,.32),snow(p+3.,16.,.4)*.6)*grow; if(lum<.05){ lum=flake*.4; ice=.6; }
  float stray=step(hash(c*2.3+k*.23),.16*V)*ink(p+dir*.1,1.)*(1.-open); lum=max(lum*(1.-.15*V),stray*.6);
  vec2 m=abs(p-M); float gap=.022+max(open*.2,V*.04), th=cell.x/px.y*1.6, len=.035; if((m.y<th*.9&&m.x>gap&&m.x<gap+len)||(m.x<th*.7&&m.y>gap&&m.y<gap+len*1.1)) if(max(H,open)>.01) return vec2(max(H,open),1.); // the crosshair waits for a mouse
  return vec2(lum,max(ice,open)); }`,
    // A bullet comes straight at you, then the camera swings round it, time slows down and the name engraved on its side turns to face you
    bullet: `float rad(float x){ return x<.08?.165-.035*(1.-smoothstep(-.62,-.42,x)):.165*pow(max(0.,1.-pow((x-.08)/.6,2.)),.8); }
float sd(vec3 q){ float l=length(q.yz), g=.009*(1.-smoothstep(.0,.016,abs(q.x+.545))); float d=l-rad(clamp(q.x,-.62,.679))+g; d*=.62; return max(d,max(-.62-q.x,q.x-.68)); }
vec2 scene(vec2 p){ float e=ease(1.,2.7,T), ph=mix(.09,1.2,e)+.09*sin(T*.3)*e-M.x*.3*e, dist=mix(9.,1.6,ease(0.,1.05,T))+.06*e; vec3 dir=vec3(cos(ph),.16*e+M.y*.2*e,sin(ph)); dir=normalize(dir); vec3 ro=dir*dist, f=-dir, r=normalize(cross(f,vec3(0,1,0))), u=cross(r,f);
  vec3 rd=normalize(f*1.5+r*p.x+u*p.y); float t=max(0.,dist-1.6), hit=0., glow=0.; vec3 q; for(int i=0;i<70;i++){ q=ro+rd*t; float d=sd(q); if(d<.002){ hit=1.; break; }
    float l=length(q.yz); for(int k=0;k<3;k++){ float x0=k==0?.72:k==1?-.1:-.6; float c=(x0-q.x)*(k==0?.5:.42)+(k==0?.0:.15); if(q.x<x0) glow+=exp(-abs(l-c)*70.)*exp(-(x0-q.x)*1.5)*.045*(.6+.8*noise(q*7.+vec3(T*1.5,0,0))); } t+=min(max(d,.006),.045); if(t>dist+1.7) break; }
  float streak=pow(noise(vec3(p.y*48.,p.x*1.6+T*.9*e+T*.1,2.)),8.)*.9*e; vec2 res=vec2(max(glow*ease(.9,2.2,T),streak*.7),glow>streak?1.:0.);
  if(hit>.5){ vec2 h=vec2(.003,0); vec3 n=normalize(vec3(sd(q+h.xyy)-sd(q-h.xyy),sd(q+h.yxy)-sd(q-h.yxy),sd(q+h.yyx)-sd(q-h.yyx))); vec3 L=normalize(r*-.5+u*.9-f*.35); float k=max(0.,dot(n,L)), rim=pow(1.-max(0.,dot(n,-rd)),3.);
    float turn=9.*(1.-ease(.4,3.1,T))+6.2832*ease(12.2,14.,mod(T,14.))+.1*sin(T*.5), v=mod(1.42-atan(q.z,q.y)+turn+3.1416,6.2832)-3.1416; // now and then it spins once more
    float gr=q.x<.1&&q.x>-.52?smoothstep(.72,.95,sin(v*7.+q.x*21.))*smoothstep(.62,.8,abs(v)):0., lum=.1+k*.7+pow(k,18.)*.6+rim*.55; lum*=1.-.55*gr;
    vec2 uv=vec2((q.x+.07)/1.+.5,v*.165/(1./nameA)+.5); float cut=smoothstep(.35,.6,word(uv,1.5)), near=smoothstep(.02,.5,word(uv,5.)); lum=mix(lum*(1.-.6*near),.82+.18*k,cut); res=vec2(lum,max(rim*.8*(1.-cut),cut)); } return res*ease(0.,.5,T); }`,
    // A smoke goes off in your face, then clears back to where it landed: plugging a doorway. The name peeks out of it, slips back in, then peeks again. The mouse pushes through the smoke
    smoke: `float puff(vec3 q){ vec3 w=q*2.1+vec3(0,-T*.2,T*.06); w+=.35*vec3(noise(w*1.2+T*.08),noise(w*1.2+9.),noise(w*1.2+17.)); float a=1.-abs(2.*noise(w)-1.), b=1.-abs(2.*noise(w*2.2+5.)-1.), c=noise(w*5.1+3.); return a*.45+b*.35+c*.2; }
float lobe(vec3 v,vec3 c,float r){ return r-length(v-c); }
float thick(vec3 q,float R){ vec3 v=q/R; float n=puff(v), b=.05*sin(T*.5); // a heap of puffs, a skirt of fog on the floor and a thin haze above
  float heap=max(max(lobe(v,vec3(0,.82+b,0),.78),lobe(v,vec3(-.78,.5-b,-.1),.62)),max(max(lobe(v,vec3(.8,.55+b,-.05),.6),lobe(v,vec3(.34,1.3-b,.1),.52)),max(lobe(v,vec3(-.42,1.22,.05),.5),lobe(v,vec3(.1,.3,-.7),.5))));
  float low=(.36-v.y*1.1-.13*length(v.xz*vec2(.8,1.))+(n-.6)*.7)*.7, haze=(1.75-length(v-vec3(0,.9,0))+v.y*.2)*.13*smoothstep(.55,.82,n); return max(max(heap*1.25+(n-.58)*.72,low),haze); }
float box(vec3 ro,vec3 rd,vec3 c,vec3 b,out vec3 n){ vec3 m=1./rd, k=abs(m)*b, a=-m*(ro-c)-k, z=-m*(ro-c)+k; float t0=max(max(a.x,a.y),a.z), t1=min(min(z.x,z.y),z.z); n=-sign(rd)*step(a.yzx,a.xyz)*step(a.zxy,a.xyz); return t0>t1||t1<0.?1e3:t0; }
vec2 scene(vec2 p){ float back=ease(1.2,2.7,T), R=mix(mix(.1,5.2,ease(.1,.95,T)),1.08,back), sway=sin(T*.16)*.16*back-M.x*.2*back;
  vec3 ro=vec3(sway*2.2,1.1+M.y*.12*back,-4.7), f=normalize(vec3(0,.86,0)-ro), r=normalize(cross(vec3(0,1,0),f)), u=cross(f,r), rd=normalize(f*1.62+r*p.x*1.6+u*p.y*1.6)+1e-5;
  float t=1e3, lum=0.; vec3 n, h; // the room: floor, wall with a doorway, crates
  float tf=-ro.y/rd.y; if(tf>0.&&tf<14.){ t=tf; h=ro+rd*t; vec2 g=abs(fract(h.xz*.8)-.5); lum=.075+.07*smoothstep(.46,.5,max(g.x,g.y)); lum*=(1.-smoothstep(1.,6.,length(h.xz))); }
  float tw=(.55-ro.z)/rd.z; h=ro+rd*tw; if(tw<t&&h.y>0.&&h.y<2.9){ float door=max(abs(h.x)-1.3,h.y-2.06); if(door>0.){ t=tw; lum=.13+.05*step(.94,fract(h.y*1.6))+.3*(1.-smoothstep(.05,.09,door)); lum*=(1.-smoothstep(1.2,4.6,abs(h.x))); } else lum=0.; }
  for(int i=0;i<3;i++){ vec3 c=i==0?vec3(2.02,.36,-.3):i==1?vec3(1.92,.96,-.22):vec3(-1.95,.3,-.55), b=i==0?vec3(.36):i==1?vec3(.24):vec3(.44,.3,.3); float tb=box(ro,rd,c,b,n); if(tb<t){ t=tb; h=(ro+rd*tb-c)/b; vec3 a=abs(h); float rim=step(.84,max(min(a.x,a.y),max(min(a.y,a.z),min(a.x,a.z)))); lum=(n.y>.5?.5:abs(n.z)>.5?.24:.13)+.26*rim; } }
  lum*=.5*ease(1.5,2.6,T);
  float peek=ease(1.9,3.3,T)*(1.-ease(13.,14.2,mod(T,16.))+ease(14.7,16.,mod(T,16.))), zn=mix(.25,-1.15,peek), own=0., near=0., W=min(4.5,px.x/px.y*zoom*3.05); // the name, inside the smoke or out in front of it
  for(int i=0;i<9;i++){ float tn=(zn+float(i)*.022-ro.z)/rd.z; h=ro+rd*tn; vec2 uv=vec2(h.x/W+.5,(h.y-.8)/(W/nameA)+.54); if(i==0) near=smoothstep(.0,.4,word(uv,5.2)); if(word(uv,1.)>.45){ if(tn<t){ t=tn; own=1.; lum=i==0?.86+.3*(uv.y-.4)+.25*exp(-sq((h.x-(fract(T*.12)*9.-4.5))*1.6)):.1; } break; } }
  float acc=0., li=0.; float s0=max(.3,4.7-R*2.1), s1=min(t,4.7+R*1.2), st=(s1-s0)/40.; if(st>0.) for(int i=0;i<40;i++){ vec3 q=ro+rd*(s0+st*(float(i)+hash(gl_FragCoord.xy)*.5)); if(q.y<0.) break; float d=thick(q,R); if(d<=0.) continue;
    float up=thick(q+vec3(-.1,.15,-.1)*R,R), k=min(1.,d*d*9.)*(1.-exp(-st*9./min(R,1.6))); k*=mix(1.,(.12+.88*smoothstep(0.,.26,length(p-M))),H*step(2.8,T)); if(own>.5) k*=mix(1.,.1+.5*(1.-smoothstep(.35,.85,q.y)),peek); k*=1.-acc; float shade=clamp(.45+(d-up)*1.35+.2*(q.y/R-.7),.17,.95)*(1.-.9*near*peek*(1.-own)); li+=k*shade; acc+=k; if(acc>.97) break; }
  return vec2(mix(lum,0.,acc)+li,max(acc*.8*(1.-li)*step(lum,li),own*(1.-acc)*(lum<.3?1.:.1))); }`,
  };
  const VERT = `#version 300 es
void main(){ gl_Position=vec4(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.,0,1); }`;
  const PICK = `#version 300 es
precision highp float; out vec4 o; uniform sampler2D sceneT, shapeT; uniform float count;
void main(){ ivec2 c=ivec2(gl_FragCoord.xy), at=c*ivec2(2,3); float v[6], most=0., ice=0.; for(int i=0;i<6;i++){ vec2 s=texelFetch(sceneT,at+ivec2(i%2,2-i/2),0).rg; v[i]=s.r; if(s.r>most){ most=s.r; ice=s.g; } }
  if(most<.03){ o=vec4(0); return; } float grain=fract(sin(dot(vec2(c),vec2(12.9898,78.233)))*43758.5453)-.5;
  for(int i=0;i<6;i++) v[i]=pow(v[i]/most,1.7)*min(1.,pow(most,.8)+grain*.12); // the contrast inside one character is what draws an edge
  float best=1e9, pick=0.; for(int g=0;g<int(count);g++){ vec3 a=texelFetch(shapeT,ivec2(g*2,0),0).rgb, b=texelFetch(shapeT,ivec2(g*2+1,0),0).rgb, p=vec3(v[0],v[1],v[2])-a, q=vec3(v[3],v[4],v[5])-b; float d=dot(p,p)+dot(q,q); if(d<best){ best=d; pick=float(g); } }
  o=vec4(pick/255.,most,ice,1); }`;
  const PRINT = `#version 300 es
precision highp float; out vec4 o; uniform sampler2D pickT, font; uniform vec2 cell; uniform vec3 bg, ink, ice; uniform float count;
void main(){ vec3 s=texelFetch(pickT,ivec2(gl_FragCoord.xy/cell),0).rgb; vec2 f=fract(gl_FragCoord.xy/cell); float k=texture(font,vec2((floor(s.r*255.+.5)+f.x)/count,1.-f.y)).a;
  o=vec4(mix(bg,mix(ink,ice,s.b*.85),min(1.,k*(.3+.95*pow(s.g,.8)))),1); }`;
  const GLYPHS = " .'`:,-~=+*_^\"!;<>()[]{}|/\\icjtrlLJTYVvxzsoeaunmwqpdbkhCOGQ0869&%#@$MWNHBXK", BG = [5 / 255, 8 / 255, 11 / 255], INK = [236 / 255, 244 / 255, 249 / 255], ICE = [140 / 255, 203 / 255, 240 / 255]; // --bg, --text and --move
  const root = document.documentElement, motion = matchMedia("(prefers-reduced-motion: reduce)"), calm = motion.matches;

  const names = Object.keys(SCENES);
  let shown = null;
  try { shown = localStorage.top } catch {} // private windows can refuse storage: they may see the same one twice
  const others = names.filter((_, i) => String(i) !== shown), top = others[Math.floor(Math.random() * others.length)];
  try { localStorage.top = names.indexOf(top) } catch {}

  const canvas = Object.assign(document.createElement("canvas"), { className: "art" }), gl = canvas.getContext("webgl2", { antialias: false, alpha: false });
  canvas.setAttribute("aria-hidden", "true");
  let draw, pick, print, target, chosen, small, picks, shapes, sheet, word, cell = [6, 10], grid = [0, 0], nameA = 5, place = { center: 0, zoom: 1, edge: -0.5, wide: 1 };
  let time = calm ? 12 : 0, playing = !calm, resting = false, visible = false, queued = false, last = 0, mouse = [0, 0], aim = [0, 0], hover = 0, touched = 0, spread = 0, pace = 0, coarse = false;

  function program(source) {
    const p = gl.createProgram();
    for (const [type, text] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, source]]) { const s = gl.createShader(type); gl.shaderSource(s, text); gl.compileShader(s); gl.attachShader(p, s) }
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) console.error(gl.getProgramInfoLog(p));
    const at = {}; for (let i = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS) ?? 0; i--;) { const { name } = gl.getActiveUniform(p, i); at[name] = gl.getUniformLocation(p, name) }
    return { use: () => gl.useProgram(p), set: (name, ...v) => { if (at[name]) gl[`uniform${v.length}f`](at[name], ...v) }, unit: (name, n) => { if (at[name]) gl.uniform1i(at[name], n) } };
  }
  function texture(old, unit, source, smooth, w, h, bytes = null) {
    gl.deleteTexture(old); const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t);
    if (source) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, source); else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, bytes);
    if (smooth) gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, smooth ? gl.LINEAR_MIPMAP_LINEAR : gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, smooth ? gl.LINEAR : gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return t;
  }
  function write() { // the logo as a picture
    const c = document.createElement("canvas"), g = c.getContext("2d"), mark = document.querySelector(".name svg"), k = 3;
    c.width = Math.ceil(mark.dataset.wide * k) + 24; c.height = 360; g.setTransform(k, 0, 0, k, 12, 30); g.fill(new Path2D(mark.dataset.open), "evenodd"); nameA = c.width / c.height;
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true); word = texture(word, 1, c, true); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
  }
  function size() {
    const w = canvas.clientWidth, h = canvas.clientHeight, dpr = Math.min(devicePixelRatio || 1, 2);
    if (!w || !h || !print) return;
    canvas.width = w * dpr; canvas.height = h * dpr;
    const cw = Math.round(Math.max(coarse ? 7 : 4, Math.min(7, w / 250)) * dpr); cell = [cw, Math.round(cw * 1.7)]; grid = [Math.ceil(canvas.width / cell[0]), Math.ceil(canvas.height / cell[1])];
    const c = document.createElement("canvas"), [a, b] = cell; c.width = GLYPHS.length * a; c.height = b;
    const g = c.getContext("2d", { willReadFrequently: true }); g.font = `700 ${b}px "Cascadia Mono", Consolas, monospace`; g.textAlign = "center"; g.textBaseline = "middle";
    [...GLYPHS].forEach((t, i) => { g.save(); g.beginPath(); g.rect(i * a, 0, a, b); g.clip(); g.fillText(t, (i + 0.5) * a, b / 2 + 1); g.restore() }); sheet = texture(sheet, 2, c, false);
    const dots = g.getImageData(0, 0, c.width, b).data, full = [], most = [0, 0, 0, 0, 0, 0]; // how much ink each character has in each of its six parts
    for (let i = 0; i < GLYPHS.length; i++) for (let n = 0; n < 6; n++) { let sum = 0, of = 0; for (let y = Math.floor((n >> 1) * b / 3); y < Math.ceil(((n >> 1) + 1) * b / 3); y++) for (let x = Math.floor((n % 2) * a / 2); x < Math.ceil((n % 2 + 1) * a / 2); x++) { sum += dots[(y * c.width + i * a + x) * 4 + 3]; of++ } full.push(sum / of); most[n] = Math.max(most[n], sum / of) }
    const shape = new Uint8Array(GLYPHS.length * 8).fill(255); full.forEach((v, i) => shape[(i / 6 | 0) * 8 + i % 6 + (i % 6 > 2 ? 1 : 0)] = 255 * v / (most[i % 6] || 1)); shapes = texture(shapes, 3, null, false, GLYPHS.length * 2, 1, shape);
    small = texture(small, 0, null, false, grid[0] * 2, grid[1] * 3); picks = texture(picks, 4, null, false, ...grid);
    for (const [to, what] of [[target, small], [chosen, picks]]) { gl.bindFramebuffer(gl.FRAMEBUFFER, to); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, what, 0) }
    // Fit the picture into the space between the menu and the words
    const menu = 16 / h,
       words = (canvas.nextElementSibling?.offsetTop ?? h) / h, free = Math.max(0.2, words - menu), asp = w / h;
    place = { center: 0.5 - menu - free * (top === "name" ? 0.44 : 0.5), // the name leaves room for its reflection
      edge: 0.5 - words, wide: Math.min(asp * 0.88, free * 0.86 * nameA), zoom: top === "bullet" ? Math.max(1, 1.22 / asp, 0.42 / free) : top === "smoke" ? Math.max(1, 1.12 / asp, 0.62 / free) : 1 };
    wake();
  }
  function setup() {
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); small = picks = shapes = sheet = word = null;
    draw = program(LIB + SCENES[top]); pick = program(PICK); print = program(PRINT); target = gl.createFramebuffer(); chosen = gl.createFramebuffer(); write(); size();
  }

  // ---------- Drawing ----------
  const wake = () => { if (!queued && visible && print) { queued = true; requestAnimationFrame(tick) } };
  function tick(now) {
    queued = false;
    if (!visible || !canvas.isConnected || gl.isContextLost()) return;
    if (playing && !resting && now - last < 12 && now >= last) return wake(); // about 60 pictures a second is plenty
    const dt = Math.min(0.05, Math.max(0, now - last) / 1000); last = now;
    if (playing && !resting) {
      if (time > 4 && !coarse) { pace += (dt - pace) * 0.03; if (pace > 0.03) { coarse = true; size() } } // under 30 pictures a second: fewer, bigger characters
      time += dt; mouse = mouse.map((v, i) => v + (aim[i] - v) * (1 - Math.exp(-dt * 9)));
      spread += (Math.min(1, touched) - spread) * (1 - Math.exp(-dt * 6)); touched *= Math.exp(-dt * 5); if (hover) hover = Math.min(1, hover + dt * 2);
    }
    if (time > 1.4) opened();
    draw.use(); gl.bindFramebuffer(gl.FRAMEBUFFER, target); gl.viewport(0, 0, grid[0] * 2, grid[1] * 3); draw.unit("nameT", 1);
    for (const [k, v] of Object.entries({ px: [canvas.width, canvas.height], cell: [cell[0] / 2, cell[1] / 3], M: mouse, T: [time], V: [spread], H: [hover], nameA: [nameA], center: [place.center], zoom: [place.zoom], edge: [place.edge], wide: [place.wide] })) draw.set(k, ...v);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    pick.use(); gl.bindFramebuffer(gl.FRAMEBUFFER, chosen); gl.viewport(0, 0, ...grid); pick.unit("sceneT", 0); pick.unit("shapeT", 3); pick.set("count", GLYPHS.length); gl.drawArrays(gl.TRIANGLES, 0, 3);
    print.use(); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, canvas.width, canvas.height); print.unit("pickT", 4); print.unit("font", 2);
    for (const [k, v] of Object.entries({ cell, bg: BG, ink: INK, ice: ICE, count: [GLYPHS.length] })) print.set(k, ...v);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    if (playing && !resting) wake();
  }

  // ---------- The opening: the menu and the words wait until the picture has settled. Any key or click skips it ----------
  const opened = () => { if (root.classList.contains("intro")) { root.classList.remove("intro"); removeEventListener("keydown", skip, true); removeEventListener("pointerdown", skip, true) } };
  const skip = e => { if (e.key !== "Tab") { e.preventDefault(); e.stopImmediatePropagation() } time = Math.max(time, 2.6); opened() };
  addEventListener("keydown", skip, true); addEventListener("pointerdown", skip, true); addEventListener("hashchange", opened);
  setTimeout(opened, 4500); // whatever happens, the page shows
  if (!gl || calm || !/^(#\/?)?$/.test(location.hash)) { time = Math.max(time, 2.6); opened() }

  addEventListener("pointermove", e => {
    if (!visible || !playing || resting) return;
    const h = canvas.clientHeight, r = canvas.getBoundingClientRect();
    aim = [(e.clientX - r.left - r.width / 2) / h * place.zoom, (0.5 - (e.clientY - r.top) / h - place.center) * place.zoom]; hover ||= 0.01;
    if (e.pointerType === "mouse") touched = Math.min(1, touched + Math.hypot(e.movementX, e.movementY) / 1600);
  });
  if (gl) {
    canvas.addEventListener("webglcontextlost", e => { e.preventDefault(); print = null });
    canvas.addEventListener("webglcontextrestored", setup);
    new IntersectionObserver(es => { visible = es.at(-1).isIntersecting; last = performance.now(); wake() }).observe(canvas);
    const sized = new ResizeObserver(size); sized.observe(canvas);
    setup();
  }

  const settle = () => { // a still picture always shows the name: not halfway through a spin, or back inside the smoke
    const round = { bullet: 14, smoke: 16 }[top]; time = Math.max(time, 3.4);
    if (round && time % round > round * 0.8) time = Math.ceil(time / round) * round;
  };
  const play = on => { if (on !== undefined) { playing = on; if (!on) settle(); opened(); last = performance.now(); wake() } return playing };
  motion.addEventListener("change", () => { if (motion.matches && playing) document.querySelector(".pause") ? document.querySelector(".pause").click() : play(false) }); // turned on while the site is open

  return { canvas, play, fit: () => size(), rest: on => { if (resting !== on) { resting = on; if (on) { settle(); opened() } last = performance.now(); wake() } } }; // stands still while VALORANT is running
})();
