# -*- coding: utf-8 -*-
# باني مشاهد للحلقات اللي مش ir-s1 ومش ٦ مشاهد بالظبط.
# بيعيد استخدام نفس القالب والمساعدات (tpl_head.HEAD/FOOT + build.scene_body) من غير ما يعدّل فيهم.
import os, sys
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from tpl_head import HEAD, FOOT
from build import scene_body

SERIES_LABEL = {
    'co-s1': 'مَجْرَى · الهندسة الساحلية · co-s1',
    'fd-s1': 'مَجْرَى · الأساسات · fd-s1',
    'fm-s1': 'مَجْرَى · إدارة المنشآت · fm-s1',
    'hy-s1': 'مَجْرَى · الهيدروليكا · hy-s1',
    'ps-s1': 'مَجْرَى · الصرف الصحي · ps-s1',
    'wt-s1': 'مَجْرَى · معالجة المياه · wt-s1',
}

def build_ep(series, ep, meta, scenes):
    assert scenes, 'no scenes'
    body = "const SCENES=[\n" + ",\n".join(
        " {caption:'%s', draw(p){\n%s\n }}" % (s['cap'], scene_body(s)) for s in scenes) + "\n];\n"
    h = HEAD
    old1 = "series:'مَجْرَى · شبكات الري · ir-s1'"
    assert old1 in h, 'HEAD series line changed'
    h = h.replace(old1, "series:'%s'" % SERIES_LABEL[series])
    old2 = "ep:'ir-s1 · __EP__'"
    assert old2 in h, 'HEAD ep line changed'
    h = h.replace(old2, "ep:'%s · __EP__'" % series)
    for k, v in (('__EP__', ep), ('__TITLE__', meta['title']), ('__EN__', meta['en']),
                 ('__SRC__', meta['src']), ('__SRC2__', meta['src2']), ('__NEXT__', meta['next'])):
        assert k in h, 'missing placeholder ' + k
        h = h.replace(k, v)
    p = os.path.join(HERE, '..', 'videos', '%s-%s.html' % (series, ep))
    open(p, 'w', encoding='utf-8').write(h + body + FOOT)
    print('wrote', os.path.abspath(p), len(h + body + FOOT))
