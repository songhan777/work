import pypdfium2 as pdf
d=pdf.PdfDocument("guide-parts/sample.pdf")
print(len(d))
text=''
for i,p in enumerate(d):
 t=p.get_textpage().get_text_range().replace('\r','').replace('\n','')
 print(i+1,len(t),t[:28],t[-28:])
 text+=t
print('print verification',all(x in text for x in ['独立开发者','手工操作减少','令牌','三条业务规则','数据构造','1,099','临时移除','贴给助手','回顾九十天','超限就告诉']))

