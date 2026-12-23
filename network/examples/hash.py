import hashlib

# 固定字符编码，确保两端对相同的字节计算摘要。
for text in ("abc", "abc\n"):
    raw = text.encode("utf-8")
    digest = hashlib.sha256(raw).hexdigest()
    print(repr(text), len(raw), digest)
