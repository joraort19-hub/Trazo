"""Los 160 pinceles, uno por uno, con eventos de lápiz a 240 Hz; y las 40 superficies."""
from lib import *
def run_brushes(S):
    ev=S.ev; G='Pinceles (186)'
    ids=ev('''()=>__trazo.BRUSHES.filter(b=>!b.mine).map(b=>[b.id,b.name,b.eng==="erase"?"bor":(b.eng==="wet"&&b.load<0.1)?"mez":b.cat,b.eng,b.scat||0])''')
    ev('()=>{T.clear();T.view1();T.resetOv();__trazo.App.set.quick=false;__trazo.App.set.lapse=false;}')
    n=120; wave=[[200+700*i/n, 400+50*math.sin(i/n*6.283), 0.15+0.75*math.sin(math.pi*i/n)**0.7] for i in range(n+1)]
    cross=[[600+30*math.sin(i/60*6.283), 250+300*i/60, 0.7] for i in range(61)]
    for bid,name,cat,eng,scat in ids:
        if cat=='mez' or cat=='bor':
            ev('''()=>{T.clear();const P=T.P();const g=__trazo.docCanvas();g.fillStyle="#fff";g.fillRect(300,250,600,150);P.setSelection(g.canvas,[300,250,900,400],false);P.fillArea([0.85,0.15,0.1],false);
              const g2=__trazo.docCanvas();g2.fillStyle="#fff";g2.fillRect(300,400,600,150);P.setSelection(g2.canvas,[300,400,900,550],false);P.fillArea([0.1,0.2,0.8],false);P.deselect();T.snap();}''')
            ev('([b,pts])=>{T.brush(b);T.dstroke(pts)}',[bid,cross]); S.wait(30)
            df=ev('()=>T.cmp()'); gl=ev('()=>T.gl()')
            if cat=='bor':
                a=ev('()=>{let m=255;for(let y=300;y<500;y+=10){const p=T.lpx(0,600+30*Math.sin((y-250)/300*6.283),y);if(p[3]<m)m=p[3];}return m}')
                check(G,'«%s»: borra por donde pasa'%name, gl==0 and df>20 and (a<200 or scat>0), [gl,a,df])   # los que salpican no siempre caen en la línea central
            else:
                check(G,'«%s»: mezcla los colores que toca'%name, gl==0 and df>12, [gl,df])
        else:
            ev('([b,pts])=>{T.clear();T.brush(b,"#1c3f8f");T.dstroke(pts)}',[bid,wave]); S.wait(30 if eng!='wc' else 60)
            st=ev('()=>T.stats(0,6)'); gl=ev('()=>T.gl()')
            ok=gl==0 and st['n']>250 and ((st['x0']<260 and st['x1']>840 and 300<st['cy']<500) or (scat>0 and st['x1']-st['x0']>400))   # los pinceles que salpican caen al azar alrededor del trazo
            check(G,'«%s»: pinta el trazo completo'%name, ok, [gl,st])
    ev('()=>{__trazo.App.set.quick=true;__trazo.App.set.lapse=true;T.clear();}')
    check(G,'los 160 pinceles sin errores de JavaScript', not S.errs(), S.errs())
def run_surfaces(S):
    ev=S.ev; G='Lienzos y papeles (40)'
    ids=ev('()=>__trazo.SURFACES.filter(s=>!s.mine).map(s=>[s.id,s.name])')
    ev('()=>{T.clear();T.view1();T.resetOv();}'); seen=set()
    stroke=[[250+700*i/60, 450, 0.55] for i in range(61)]
    for sid,name in ids:
        r=ev('''([id,pts])=>{const P=T.P();T.clear();const t0=performance.now();P.setSurface(__trazo.SURFACE_BY_ID[id]);const ms=performance.now()-t0;
          T.brush("carboncillo-vine","#1b1b1b");if(!__trazo.BRUSH_BY_ID["carboncillo-vine"])T.brush("lapiz-8b","#1b1b1b",{size:40});T.dstroke(pts);
          const e=P.exportPixels(0.25,true,false);let s=0,mn=255,mx=0;for(let i=0;i<e.px.length;i+=4){const v=e.px[i+1];s=(s+v*((i>>2)%977+1))%2147483647;}
          for(let y=10;y<60;y++)for(let x=10;x<120;x++){const v=e.px[(y*e.w+x)*4+1];if(v<mn)mn=v;if(v>mx)mx=v;}
          const st=T.stats(0,10);return {ms:Math.round(ms),hash:s,rng:mx-mn,n:st.n,gl:T.gl(),cur:P.paper.id}}''',[sid,stroke])
        ok=r['gl']==0 and r['cur']==sid and r['rng']>=1 and r['n']>800 and r['hash'] not in seen and r['ms']<1500
        seen.add(r['hash'])
        check(G,'«%s»: se aplica, muestra su textura y el carbón agarra el grano'%name, ok, r)
    ev('()=>{T.P().setSurface(__trazo.SURFACE_BY_ID["lino-medio"]);T.clear();}')
    check(G,'las 40 superficies sin errores de JavaScript', not S.errs(), S.errs())
if __name__=='__main__':
    S=Sess()
    try: run_brushes(S); run_surfaces(S)
    finally:
        print(S.errs()); S.close()
    report(OUT+'r_brushes.txt')
