import re
h = open('/tmp/tools.html', encoding='utf-8').read()
t = re.sub('<[^>]+>', ' ', h)
t = re.sub(r'\s+', ' ', t)
names = ['Excel', 'AutoCAD', 'Civil 3D', 'GIS', 'HEC-HMS', 'HEC-RAS 1D', 'HEC-RAS 2D', 'EPANET',
         'SWMM', 'HY-8', 'MODFLOW', 'WaterCAD', 'Revit', 'Python', 'MATLAB']
present = [n for n in names if n in t]
print('present', len(present), present)
print('counts:', re.findall(r'[٠-٩0-9]+\s*(?:موضوع|موضوعًا)', t)[:5])
