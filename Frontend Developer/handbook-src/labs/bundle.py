from pathlib import Path
from zipfile import ZipFile,ZIP_DEFLATED
import re
out=Path('output')
name='前端算法技术手册'
file=out/(name+'.html')
original=out/(name+'-原交互版.html')
text=file.read_text(encoding='utf8')
prior=original.read_text(encoding='utf8')
assert 'id="studio"' in text and 'id="studio"' not in prior
assert all(text.count(k)==prior.count(k) for k in ['<section>','<h3 id=','<div class="codeblock">','rel="noopener noreferrer"'])
assert '<script src=' not in text and '<link rel="stylesheet"' not in text
cases=sorted(Path('tmp/lab-check/examples').glob('*.ts'))
assert len(cases)==70
lines=['# 前端算法技术手册 · 交互演示版','','直接用浏览器打开同目录的 HTML，演示与手册均可离线使用。外部资料链接需要联网。','','## 使用方法','',
'1. 从目录搜索，或按章节筛选。双向箭头可切换演示。','2. 在输入框内编辑参数，按回车或点击“应用输入”。“换组示例”用于比较两套预设。','3. 用上一步、下一步、自动播放和进度条浏览步骤。速度可选 0.5 至 16 倍，首尾按钮可跳到起点或结果。','4. 观察橙色标记、说明和 TypeScript 高亮行。时间与空间复杂度针对教学实现，不包括生成回放帧、绘图和输入校验。','5. 点章节号或“阅读原理与案例”回到正文。在同一页切换演示会保留各自的参数和进度，刷新后重置。','','在键盘焦点离开输入框时，左右键控制单步，Home 和 End 跳转，空格切换播放，斜杠定位搜索。手机点“切换算法”打开目录。','','## TypeScript 源码','','每个文件分别导出一个或多个函数。注释列出界面默认输入，调用时按函数签名传入已解析的参数。文件通过 TypeScript 6.0.3 的 strict 检查，使用 ES2022 目标与 DOM 类型。涉及网络、框架、协作或设备的演示采用简化模型，具体前提见对应分析。','','## 目录','','| 章节 | 名称 | 源文件 |','|---|---|---|']
for i,f in enumerate(cases,1):
  src=f.read_text(encoding='utf8')
  entry,topic=re.search(r'(\d\d\.\d+)\s+(.+)',src.splitlines()[0]).groups()
  assert f.name.startswith('%02d-'%i) and 'export { ' in src
  lines.append('| '+entry+' | '+topic+' | ['+f.name+'](TypeScript/'+f.name+') |')
arch=out/(name+'-交互演示与源码.zip')
with ZipFile(arch,'w',compression=ZIP_DEFLATED) as z:
 z.write(file,arcname=file.name)
 z.writestr('使用说明.md','\n'.join(lines)+'\n')
 for f in cases:z.write(f,'TypeScript/'+f.name)
with ZipFile(arch) as z:
 assert z.testzip() is None
 assert z.read(file.name)==file.read_bytes() and len(z.namelist())==72
 assert all(z.read('TypeScript/'+f.name)==f.read_bytes() for f in cases)
 print(arch,len(z.namelist()),arch.stat().st_size)
print('正文小节',text.count('<h3 id='),'原有代码块',text.count('<div class="codeblock">'))

