"""Regenerate the offline sprites with Python, Pillow and Node. Run from any directory."""
from pathlib import Path
from PIL import Image, ImageDraw
from io import BytesIO
import base64, json, re, subprocess
ROOT=Path(__file__).resolve().parent.parent
K='#24243b'; H='#42324b'; S='#ffcc96'; P='#fff3d6'; Y='#ffc558'; R='#ff7969'; B='#697ed3'; M='#76e2c1'; D='#355471'; W='#ffffff'; T='#348f8c'; L='#a4e3ee'; V='#ae9ade'; Q='#cb765e'

def scene(id,f,ops,icon):
    im=Image.new('RGB',(100,38),K); d=ImageDraw.Draw(im)
    def r(x,y,w,h,c):
        if w>0 and h>0:d.rectangle((x,y,x+w-1,y+h-1),fill=c)
    def line(x,y,X,Y,c,w=1):d.line((x,y,X,Y),fill=c,width=w)
    def dot(x,y,n,c):d.ellipse((x-n,y-n,x+n,y+n),fill=c)
    def spark(x,y,c):r(x-2,y,5,1,c);r(x,y-2,1,5,c)
    b=[0,0,1,2,2,2,1,0][f];a=f%2
    def head(x,y,look=1,sleep=False,hair=H):
        def box(i,j,w,h,c):r(x+(i if look==1 else 15-i-w),y+j,w,h,c)
        box(2,0,11,14,K);box(0,2,15,10,K);box(2,2,11,9,hair);box(1,3,13,5,hair);box(3,1,9,4,hair)
        box(5,5,9,7,S);box(3,8,3,3,S);box(7,5,2,2,hair);box(2,4,4,5,hair);box(4,2,4,1,'#795673')
        box(7,8,8,1,K);box(10,9,2,0 if sleep else 2,K);box(7,10,2,1,R);box(12,11,2,1,Q)
    def floor():
        r(0,0,100,38,D);r(0,27,100,11,K);r(0,28,100,1,B)
        for x in range(0,100,12):r(x,35,9,1,D)
    def plant(x,y):
        r(x,y,8,6,Q);r(x-1,y,10,2,R);r(x+3,y-9,2,9,T)
        for i in range(4):line(x+4,y-2-i,x+(8 if i%2 else -1),y-5-i*2,M if i%2 else T,3)
    def sky(night=False):
        r(0,0,100,38,D if night else L);r(0,12,100,14,B if night else '#ffe4ac');dot(77,7,5,P if night else Y)
        if night:dot(79,5,4,D)
        for j in range(8):
            x=j*13;r(x,16-j%3*3,12,12,K if night else '#8a9ccc')
            for i in range(3):r(x+2+i*3,18-j%3*3,2,3,P if (j+i)%3 else Y)
            if night:r(x+2,2+j*7%9,1+a*(j==1),1,W)
    def person(x,y,look=1,col=B):
        r(x+1,y+13,14,14,K);r(x+3,y+13,10,13,col);r(x+6,y+13,4,3,P);head(x,y,look,hair=H if look==1 else Q)
    if id=='gym':
        floor();r(0,0,100,3,K);r(0,5,100,2,R)
        for x in [5,73]:
            r(x,9,22,17,K);r(x+2,11,18,13,'#6386ab');line(x+3,18,x+9,12,L,2);line(x+4,22,x+14,12,L)
            r(x+2,24,2,8,K);r(x+18,24,2,8,K)
            for j in [20,26]:
                r(x,j+3,22,2,H)
                for i in [1,12]:
                    r(x+i,j,8,2,P)
                    for t in [0,6]:r(x+i+t,j-1,3,5,K);r(x+i+t,j-1,2,2,B)
        r(29,34,42,3,T);r(31,34,38,1,M)
        squat=[4,3,1,0,0,1,3,4][f];bar=[24,13,7,4,4,7,13,24][f];y=8+squat
        for side in [-1,1]:
            x=50+side*4;line(x,25+squat,50+side*(6+squat),30,K,5);line(50+side*(6+squat),30,50+side*7,34,S,3);r(47+side*8,33,7,2,P)
        r(43,y+11,15,8,K);r(45,y+12,11,6,R);r(48,y+14,4,2,P);head(43,y)
        for side in [-1,1]:
            x=50+side*11;line(50+side*5,y+13,x,bar+1,K,5);line(50+side*5,y+13,x,bar+1,S,3)
            if f in (3,4):spark(50+side*22,12+a,Y)
        r(29,bar-1,43,3,K);r(30,bar,41,1,P)
        for x in [32,64]:
            r(x-1,bar-4,6,10,K);r(x,bar-3,4,8,R);r(x,bar-3,1,7,Y);r(x+2,bar-3,1,8,Q)
        for x in [37,59]:r(x,bar-1,4,4,S)
    elif id in ('shower','reform'):
        r(0,0,100,38,T)
        for x in range(0,100,10):
            for y in range(0,38,9):r(x,y,9,8,'#62c0cd' if (x+y)%3 else '#84d6d5')
        r(0,2,43,3,D);r(40,3,3,4,D);r(35,6,13,2,D);r(33,8,17,2,K);r(35,8,13,1,L)
        for i in range(9):
            for j in [0,10]:
                y=(f*5+i*7+j)%20; x=34+i*2+(i-4)*y//10
                line(x,11+y,x+(i-4)//3,14+y,W if i%2 else L)
        r(78,22,22,3,D)
        for x,c,h in [(81,R,8),(88,Y,11),(95,B,6)]:r(x,22-h,4,h,c);r(x+1,20-h,2,2,K);r(x,24-h,4,3,P)
        head(40,14+b);dot(43,14+b,4,P);dot(48,13+b,4,W);dot(52,15+b,3,P)
        for i in range(18):dot(i*6,29+(i+f)%3,5,L);dot(i*6,30+(i+f)%3,4,W)
        r(0,30,100,8,P);r(0,32,100,6,B);r(0,33,100,1,V)
        for i in range(5):
            x=8+i*15+b;y=27-(i*7+f*3)%24;dot(x,y,2,P);dot(x,y,1,L);r(x-1,y-1,1,1,W)
        if f>=2:
            y=11-b;dot(65,y,5,K);dot(65,y,4,Y);r(63,y+3,5,4,K);r(64,y+4,3,1,P);r(63,y-2,2,2,W)
            if f in [3,4,5]:
                for i in [-1,1]:spark(65+8*i,y-3+a,P)
    elif id in ('walk','moon'):
        sky(id=='moon');r(0,23,100,15,T);r(0,28,100,10,'#bb8793' if id=='moon' else '#f4bc84')
        for i in range(5):r((i*24-f*3)%120-10,30+i%3*3,9,1,P)
        for x in [12,87]:
            r(x,12,4,17,H);dot(x,12,10,T);dot(x-3,9,8,M);dot(x+5,12,5,'#50b297');r(x,6,4,2,P)
        stride=[0,3,5,3,0,-3,-5,-3][f];y=6+(f%4 in (0,3));person(42,y);r(37,y+12,7,11,K);r(38,y+13,5,8,R);r(43,27,14,6,'#f4bc84' if id=='walk' else '#bb8793')
        for sign in [-1,1]:
            x=49+sign*stride;line(49,y+22,x,33,K,4);r(x-1,33,6,2,P)
        line(48,y+15,48-stride,y+21,S,3);r(46-stride,y+20,4,3,S)
        if id=='moon':r(42-stride,28,11,6,H);r(43-stride,30,9,1,Y)
        for i in range(4):r(22+17*i-f,3+(i*5+f*2)%21,3,2,R if i%2 else Y)
    elif id in ('sleepin','nap'):
        sky(id=='sleepin');r(0,0,15,38,H);r(54,0,46,38,H);r(33,0,2,23,K);r(14,20,42,3,K);r(0,23,100,15,K)
        r(6,13,5,23,Q);r(9,29,71,5,Q);r(76,23,4,13,Q);r(12,22,62,8,P);r(13,19,24,9,V);head(20,13+b,1,True)
        r(34,20-b,39,10+b,B);r(34,20-b,5,10+b,L)
        for i in range(3):spark(45+i*11,25-b+i%2,Y)
        for i in range(2):
            x=37+i*8+b;y=12-(f+i*4)%8;r(x,y,5,1,P);line(x+4,y,x,y+4,P);r(x,y+4,5,1,P)
        plant(86,24)
    elif id in ('meeting','pitch','network','pie','talk'):
        floor();r(10,2,56,25,K);r(12,4,52,21,P);r(15,6,31,2,D)
        for i in range(4):r(16,11+i*3,14-i%2*4,1,B);h=min(4+i*3,3+f*2);r(34+i*7,23-h,5,h,[M,Y,R,B][i])
        person(65,7,-1);line(67,22,60,20-b,S,3);line(60,20-b,50,17-3*b,K);dot(50,17-3*b,1,R);plant(89,23)
        for i in range(5):dot(10+18*i,37+(i+f//3)%2,8,K);r(6+18*i,31+(i+f//3)%2,6,1,H)
    elif id in ('gossip','report','coffee','lunch','ask','collab','ring','hello','bigname','second'):
        floor();r(0,1,100,3,Q);r(0,4,100,2,Y);plant(5,25);r(82,7,14,15,K);r(84,9,10,11,P)
        for i in range(3):r(85,11+i*3,7,1,Q)
        person(23,8+b);person(63,10-b,-1,R);r(0,30,100,8,H);r(0,30,100,3,'#ebad75');r(0,33,100,1,Q)
        x=40+4*b;line(30,25,x,26-b,S,3);line(68,26,60-b,25,S,3)
        if id=='gossip':
            x=38+[0,1,3,6,8,7,4,1][f];y=19-3*b
            for i in range(8):r(x+i,y+i,17-2*i,2,T if i>5 else M);r(x+i+1,y+i,15-2*i,1,R if i<6 else M)
            for i in range(3):r(x+4+i*4,y+1+i%2,1,2,K)
            for i in [0,1]:spark(x-4+i*24,y-1+a,Y)
        elif id in ('coffee','report'):
            for i in [0,1]:
                x=41+i*14-(b*2 if not i else -b);y=22-2*b;r(x,y,8,8,Y if id=='report' else Q);r(x-1,y-1,10,2,P)
                if id=='report':r(x+2,y-6,2,6,R);r(x+2,y+5,2,2,K);r(x+5,y+4,2,2,K)
                else:r(x+2+a,y-6,1,3,P);r(x+3-a,y-9,1,3,P)
        elif id=='lunch':
            r(x,20-b,16,9,R);r(x+1,21-b,14,6,P);dot(x+7,24-b,2,Y);r(x+11,22-b,3,4,T);r(x-1,26-b,18,2,Q)
        else:
            x=38 if f<4 else 45;r(x,5,17,9,P);r(x+(2 if f<4 else 13),14,2,2,P)
            for i in range(1+f%3):r(x+3+i*4,9,2,2,D)
            r(42,28,17,2,P);r(45,28,10,1,B)
    elif id=='slack':
        sky();r(0,21,100,17,T);person(15,5);r(0,28,43,10,Q);r(0,28,43,2,Y);line(23,23,33,19-b,S,3);line(32,20-b,63,6-b,H,2);line(63,6-b,63,26-b,P);dot(63,26-b,2,R)
        for i in range(7):r(45+(i*8+f)%54,29+(i*7)%9,5,1,M)
        x=74-f*3;r(x,31-b,8,4,Y);r(x+8,30-b+a,3,5,R);r(x+1,32-b,1,1,K)
    else:
        for op in ops:r(*op)
        if id=='allnight':
            r(5,4,20,18,K);dot(13,10,4,P);dot(15,8,4,K);r(21,7,1,1,P);r(19,15,1,1,Y)
    if id in ('meeting','pitch','network','pie','talk','ask','collab','ring','hello','bigname','second','reform'):
        x=85 if id not in ('meeting','pitch','network','pie','talk') else 2
        y=10 if x==85 else 6
        r(x-2,y-2,11,11,K);r(x-1,y-1,9,9,D)
        for i,row in enumerate(bytes.fromhex(icon)):
            for j in range(5):
                if row&(16>>j):r(x+j+1,y+i+1,1,1,Y if i==f else P)
    return im

def build():
    data=json.loads(subprocess.check_output(['node','tools/desk.cjs'],cwd=ROOT))
    assets={}
    for id,frames in data["all"].items():
        icon=data["MOTIONS"].get(id,[None,None])[1]
        images=[scene(id,f,ops,icon) for f,ops in enumerate(frames)]
        buf=BytesIO();still=BytesIO();images[3].save(still,'PNG')
        duration=160 if id in ('idle','nap','sleepin') else 100 if id in ('gym','shower','gossip','slack') else 80
        images[0].save(buf,'GIF',save_all=True,append_images=images[1:],duration=duration,loop=0,disposal=1,optimize=True)
        buf.seek(0);gif=Image.open(buf)
        assert gif.info['loop']==0 and gif.n_frames>=3 and gif.size==(100,38), (id,gif.n_frames)
        for f,original in enumerate(images):
            gif.seek(0);total=0
            while total+gif.info['duration']<=f*duration:
                total+=gif.info['duration'];gif.seek(gif.tell()+1)
            assert gif.convert('RGB').tobytes()==original.tobytes(),(id,f)
        assets[id]=[base64.b64encode(x.getvalue()).decode() for x in (buf,still)]
    path=ROOT/'index.html';html=path.read_text('utf8')
    block='/* GIFS_BEGIN */const SCENES={\n'+',\n'.join(json.dumps(k)+':'+json.dumps(v) for k,v in assets.items())+'\n};/* GIFS_END */'
    html,n=re.subn(r'/\* GIFS_BEGIN \*/.*?/\* GIFS_END \*/',block,html,flags=re.S);assert n==1
    path.write_text(html,'utf8');print(len(assets),'verified loops, bytes:',len(block))
if __name__=='__main__':build()
