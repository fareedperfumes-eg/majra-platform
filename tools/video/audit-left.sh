#!/bin/sh
# audit-left.sh <file.mp4> — بيقيس كثافة التفاصيل في العمود الشمال مقابل اليمين لكل مشهد.
# الفكرة: عمود شمال فاضي = تباين (YSTD) منخفض جدًا في الشمال مقابل اليمين.
f="$1"
for t in 2 8 15 25 40 60 90 120 150 180; do
  l=$(ffmpeg -v error -ss $t -i "$f" -frames:v 1 -vf "crop=900:800:60:140,signalstats,metadata=print:key=lavfi.signalstats.YSTD" -f null - 2>&1 | sed -n 's/.*YSTD=//p' | head -1)
  r=$(ffmpeg -v error -ss $t -i "$f" -frames:v 1 -vf "crop=900:800:960:140,signalstats,metadata=print:key=lavfi.signalstats.YSTD" -f null - 2>&1 | sed -n 's/.*YSTD=//p' | head -1)
  echo "$t ${l:-NA} ${r:-NA}"
done
