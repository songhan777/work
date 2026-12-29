import html5lib,re,sqlite3
html=open('ai-programmer-guide.html',encoding='utf-8').read()
p=html5lib.HTMLParser()
p.parse(html)
assert not p.errors, p.errors
print("HTML valid / no network dependencies",not re.search(r'(?:src|href)="(?:https?:)?//[^"]*(?:css|js|jpg|png|woff2)"',html))
print("links",len(re.findall('<a href="https:|<a class="ref" href="https:',html)))
db=sqlite3.connect(':memory:')
db.execute('create table orders (id integer primary key, order_no text, shop_id integer, tenant_id integer, paid_at integer, paid_cents integer)')
db.execute("insert into orders values (1,'ORD-0602-001',18,10,86400,1099)")
def cents(start,end,mode):
 sql='SELECT paid_cents FROM orders where tenant_id=? and shop_id in (?) and '+('paid_at BETWEEN ? AND ?' if mode else 'paid_at >= ? AND paid_at < ?')+' ORDER BY paid_at,id LIMIT 50001'
 return sum(row[0] for row in db.execute(sql,(10,18,start,end)))
for closed in [True,False]:
 values=[cents(0,86400,closed),cents(86400,172800,closed),cents(0,172800,closed)]
 assert values==([1099,1099,1099] if closed else [0,1099,1099])
 print('in-memory range check',closed,values)

