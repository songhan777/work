// 前端算法技术手册  04.3  中文倒排索引
// 按词建立文档列表，跳过单篇内的重复词，再查询一个词的命中项。
// 时间 O(T + P + k)    空间 O(D + P + L)
// T 为分词和规范化成本，P 为不同词与文档的关联数，D 为不同词数，L 为最长文档的中间数据。哈希均摊按常数估算，读取 k 条结果另需 O(k)。
// 以下为界面输入，代码函数接收解析后的参数。
// 文档，用 | 分隔  广州 退款 | 上海 配送 | 广州 配送 | 广州 退款 退款    最多 6 篇，分词由浏览器完成
// 查找单词  退款    输入单个完整词

function inverted(docs:string[], query:string) {
  const seg=new Intl.Segmenter('zh',{granularity:'word'})
  const index=new Map<string,number[]>()
  docs.forEach((doc,id)=>{
    const text=doc.normalize('NFKC').toLowerCase()
    const seen=new Set<string>()
    for (const t of seg.segment(text)) {
      if (!t.isWordLike) continue
      const word=t.segment
      if (seen.has(word)) continue
      seen.add(word)
      if (!index.has(word)) index.set(word,[])
      index.get(word)!.push(id)
    }
  })
  return index.get(query) ?? []
}

export { inverted }
