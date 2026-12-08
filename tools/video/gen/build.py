import sys
sys.path.insert(0,'/tmp/gen')
from tpl_head import HEAD, FOOT

WH='WH'; TQ='TQ'; GOLD='GOLD'; SOFT='SOFT'

def win(n): return "seg(p,%.2f,%.2f)" % (0.06+0.055*n, 0.28+0.055*n)

def scene_body(sc):
    out=[]; n=0
    out.append("   card(80,232,1760,604,seg(p,0,0.24),GOLD);")
    out.append("   divider(seg(p,0.08,0.30));")
    for code in sc.get('js',[]):
        a=win(n); n+=1
        out.append("   {const a=%s;\n%s\n   }" % (a, code.replace('{a}','a')))
    for (x,y,w,h,label,color,size) in sc.get('boxes',[]):
        a=win(n); n+=1
        out.append("   box(%d,%d,%d,%d,'%s',%s,%s,%d);" % (x,y,w,h,label,color,a,size))
    for (y,text,color,size) in sc.get('rows',[]):
        a=win(n); n+=1
        out.append("   row(1790,%d,'%s',%s,%s,%d);" % (y,text,color,a,size))
    for (y,text) in sc.get('subs',[]):
        a=win(n); n+=1
        out.append("   sub(1790,%d,'%s',%s);" % (y,text,a))
    for (y,sign,numt,label,color) in sc.get('eqs',[]):
        a=win(n); n+=1
        out.append("   eqRow(%d,'%s','%s','%s',%s,%s);" % (y,sign,numt,label,color,a))
    return "\n".join(out)

def build(ep, meta, scenes):
    assert len(scenes)==6, len(scenes)
    body="const SCENES=[\n" + ",\n".join(
        " {caption:'%s', draw(p){\n%s\n }}" % (s['cap'], scene_body(s)) for s in scenes) + "\n];\n"
    h=HEAD
    for k,v in (('__EP__',ep),('__TITLE__',meta['title']),('__EN__',meta['en']),
                ('__SRC__',meta['src']),('__SRC2__',meta['src2']),('__NEXT__',meta['next'])):
        h=h.replace(k,v)
    p="/tmp/mp-main/tools/video/videos/ir-s1-%s.html" % ep
    open(p,'w',encoding='utf-8').write(h+body+FOOT)
    print('wrote',p,len(h+body+FOOT))
